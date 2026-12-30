import 'package:flutter/foundation.dart';

import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import 'payment_codes.dart';
import 'payment_models.dart';

/// « −120 000 FCFA » for a charge, « +35 000 FCFA » for money received.
String signedAmountLabel(TransactionType type, int amount) => '${type.isIncoming ? '+' : '−'}${formatFcfa(amount)}';

final _e164 = RegExp(r'^(\+\d{3})(\d{2})(\d+)(\d{2})(\d{2})$');

/// The masked form the API returns (RG-PAY-06): « +229 01 ** ** 00 02 ».
/// Shown before an owner confirms a new payout number.
String maskPhoneNumber(String e164) {
  final match = _e164.firstMatch(e164);
  if (match == null) {
    final head = e164.length < 4 ? e164 : e164.substring(0, 4);
    final tail = e164.length < 4 ? e164 : e164.substring(e164.length - 4);
    return '$head ** ** $tail';
  }
  return '${match[1]} ${match[2]} ** ** ${match[4]} ${match[5]}';
}

/// « 01 •• •• 00 02 » (Figma 20): the masked number without its country code.
String nationalMaskedNumber(String masked) =>
    masked.replaceFirst(RegExp(r'^\+\d{3} '), '').replaceAll('*', '•');

/// Where the deposit stands (D-001), or null when none was collected.
String? depositOutcomeLabel(DepositBalance deposit) {
  if (deposit.collected <= 0) return null;
  if (deposit.held > 0) return 'Conservée en séquestre jusqu’à la fin de la location';
  if (deposit.retained <= 0) return 'Restituée';
  return deposit.released > 0 ? 'Retenue en partie après litige' : 'Retenue après litige';
}

/// Period filter of the history (`from`; `to` is left open).
enum TransactionPeriod {
  all('Toutes les dates'),
  last30Days('30 derniers jours'),
  last12Months('12 derniers mois');

  const TransactionPeriod(this.label);

  final String label;

  DateTime? fromDate(DateTime now) => switch (this) {
    all => null,
    last30Days => now.subtract(const Duration(days: 30)),
    last12Months => DateTime.utc(now.year - 1, now.month, now.day, now.hour, now.minute),
  };
}

/// Filters of the history; [key] names its offline copy.
@immutable
class TransactionFilter {
  const TransactionFilter({this.type, this.period = TransactionPeriod.all});

  /// Null: every type.
  final TransactionType? type;
  final TransactionPeriod period;

  String get key => '${type?.apiName ?? 'ALL'}:${period.name}';

  TransactionFilter copyWith({TransactionType? Function()? type, TransactionPeriod? period}) =>
      TransactionFilter(type: type == null ? this.type : type(), period: period ?? this.period);

  @override
  bool operator ==(Object other) => other is TransactionFilter && other.key == key;

  @override
  int get hashCode => key.hashCode;
}

/// The receipt as plain text, to copy or paste in a message (no PDF, D-032).
String receiptAsText(Receipt receipt) {
  final lines = <String>[
    receipt.issuer,
    '${receipt.type.label} n° ${receipt.number}',
    'Émis le ${formatDateTime(receipt.issuedAt.toLocal())}',
    if (receipt.bookingReference case final reference?) 'Réservation $reference',
    if (receipt.items.isNotEmpty) _coveredBookings(receipt.items.length),
    for (final item in receipt.items)
      '${item.bookingReference == null ? 'Réservation' : 'Réservation ${item.bookingReference}'} : ${formatFcfa(item.amount)}',
    '',
    for (final line in receipt.lines) '${line.kind.label} : ${formatFcfa(line.amount)}',
    'Total : ${formatFcfa(receipt.amount)}',
    '',
    if (receipt.phoneMasked case final phone?) '${operatorLabel(receipt.operator)}, $phone',
    if (receipt.providerReference case final reference?) 'Référence de l’opération : $reference',
  ];
  return lines.join('\n').replaceAll(RegExp(r'\n{3,}'), '\n\n').trim();
}

String _coveredBookings(int count) => count > 1 ? '$count réservations' : '1 réservation';

/// What a failed payout account change asks the owner to do
/// (docs/api/MFC-06.md, « Coordonnées de versement »).
enum PayoutCodeIssue {
  /// Wrong code: type it again.
  wrongCode,

  /// Expired, too many tries or missing: ask for a new code.
  newCodeNeeded,

  /// The account has no verified phone to receive the code.
  phoneUnverified,

  /// The number or operator is refused, or anything else: fix the form.
  other;

  static PayoutCodeIssue fromCode(String code) => switch (code) {
    'OTP_INVALID' => wrongCode,
    'OTP_EXPIRED' || 'OTP_TOO_MANY_ATTEMPTS' || 'PAYOUT_ACCOUNT_CODE_REQUIRED' => newCodeNeeded,
    'PAYOUT_ACCOUNT_PHONE_UNVERIFIED' => phoneUnverified,
    _ => other,
  };
}
