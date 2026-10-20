import '../../bookings/domain/booking_codes.dart';
import '../../vehicles/domain/vehicle_codes.dart';

/// `type` of the history (docs/api/MFC-06.md, MFC-06F).
enum TransactionType {
  charge('CHARGE', 'Paiement'),
  refund('REFUND', 'Remboursement'),
  depositSettlement('DEPOSIT_SETTLEMENT', 'Restitution de caution'),
  payout('PAYOUT', 'Versement'),

  /// A type added by the API after this version of the app.
  unknown('', 'Opération');

  const TransactionType(this.apiName, this.label);

  final String apiName;
  final String label;

  /// Money received by the user; a charge is the only money paid.
  bool get isIncoming => this != charge;

  static TransactionType fromApi(Object? value) =>
      values.firstWhere((type) => type != unknown && type.apiName == value, orElse: () => unknown);
}

/// `state`: the status shared by every type (MFC-06F §7).
enum TransactionState {
  pending('PENDING', 'En attente', StatusTone.warning),
  succeeded('SUCCEEDED', 'Réussie', StatusTone.success),
  failed('FAILED', 'Échouée', StatusTone.danger),
  cancelled('CANCELLED', 'Annulée', StatusTone.neutral),
  refunded('REFUNDED', 'Remboursée', StatusTone.info),
  unknown('', 'Statut inconnu', StatusTone.neutral);

  const TransactionState(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static TransactionState fromApi(Object? value) =>
      values.firstWhere((state) => state != unknown && state.apiName == value, orElse: () => unknown);
}

/// Detailed status of a charge (« Machine d'état d'un encaissement »).
enum ChargeStatus {
  initiated('INITIATED', 'Initié'),
  pending('PENDING', 'En attente de validation'),
  succeeded('SUCCEEDED', 'Payé'),
  failed('FAILED', 'Refusé'),
  timeout('TIMEOUT', 'Délai dépassé'),
  cancelled('CANCELLED', 'Annulé'),
  partiallyRefunded('PARTIALLY_REFUNDED', 'Remboursé en partie'),
  refunded('REFUNDED', 'Remboursé'),
  unknown('', '');

  const ChargeStatus(this.apiName, this.label);

  final String apiName;
  final String label;

  static ChargeStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

/// Status of a refund or a deposit settlement (MFC-06D).
enum RefundStatus {
  requested('REQUESTED', 'À traiter', StatusTone.warning),
  inProgress('IN_PROGRESS', 'En cours', StatusTone.info),
  refunded('REFUNDED', 'Effectué', StatusTone.success),

  /// The renter was told « Remboursement retardé »; the staff retries.
  failed('FAILED', 'Retardé', StatusTone.danger),
  unknown('', '', StatusTone.neutral);

  const RefundStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static RefundStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

/// Status of a payout to an owner (MFC-06E).
enum PayoutStatus {
  held('HELD', 'Retenu', StatusTone.warning),
  ready('READY', 'Prêt au versement', StatusTone.info),
  inProgress('IN_PROGRESS', 'En cours', StatusTone.info),
  paid('PAID', 'Versé', StatusTone.success),
  failed('FAILED', 'Échoué', StatusTone.danger),
  unknown('', '', StatusTone.neutral);

  const PayoutStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static PayoutStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

/// Why a payout is `HELD`, with what the owner can do about it.
enum PayoutBlocker {
  accountMissing(
    'PAYOUT_ACCOUNT_MISSING',
    'Coordonnées de versement manquantes',
    'Renseignez le numéro Mobile Money qui recevra vos revenus.',
  ),
  kycNotVerified(
    'KYC_NOT_VERIFIED',
    'Identité non vérifiée',
    'Terminez la vérification de votre identité pour recevoir vos revenus.',
  ),
  unknown('', 'Versement retenu', 'Contactez le support pour en connaître la raison.');

  const PayoutBlocker(this.apiName, this.label, this.guidance);

  final String apiName;
  final String label;
  final String guidance;

  static PayoutBlocker fromApi(Object? value) =>
      values.firstWhere((blocker) => blocker != unknown && blocker.apiName == value, orElse: () => unknown);
}

const _waitLabels = {
  'BOOKING_NOT_FINISHED': 'Location pas encore terminée',
  'PAYOUT_DELAY': 'Délai de sécurité après la location',
  'DISPUTE_OPEN': 'Litige en cours',
  'REFUND_IN_PROGRESS': 'Remboursement en cours',
  'HELD_BY_ADMIN': 'Retenue appliquée par Wayicar',
};

/// `wait` of an earning: null when it can be paid out.
String earningWaitLabel(String? wait) => wait == null ? 'Prêt à être versé' : _waitLabels[wait] ?? humanizeCode(wait);

/// Documents of MFC-06G, numbered by series (D-032: no PDF yet).
enum ReceiptType {
  payment('PAYMENT_RECEIPT', 'RP', 'Reçu de paiement'),
  refund('REFUND_RECEIPT', 'RR', 'Reçu de remboursement'),
  payoutStatement('PAYOUT_STATEMENT', 'JV', 'Justificatif de versement'),
  unknown('', '', 'Justificatif');

  const ReceiptType(this.apiName, this.series, this.label);

  final String apiName;
  final String series;
  final String label;

  /// By `type`, or by the series of [number] when the type is new.
  static ReceiptType fromApi(Object? type, String number) {
    for (final value in values) {
      if (value != unknown && value.apiName == type) return value;
    }
    for (final value in values) {
      if (value != unknown && number.startsWith('${value.series}-')) return value;
    }
    return unknown;
  }
}

/// The detailed status of a history item, in words.
String transactionStatusLabel(TransactionType type, String status) {
  final label = switch (type) {
    TransactionType.charge => ChargeStatus.fromApi(status).label,
    TransactionType.refund || TransactionType.depositSettlement => RefundStatus.fromApi(status).label,
    TransactionType.payout => PayoutStatus.fromApi(status).label,
    TransactionType.unknown => '',
  };
  return label.isEmpty ? humanizeCode(status) : label;
}

/// « MTN Mobile Money »; an operator unknown to this version keeps its code.
String operatorLabel(String? code) {
  if (code == null) return 'Mobile Money';
  for (final operator in PaymentOperator.values) {
    if (operator.apiName == code) return operator.label;
  }
  return code;
}
