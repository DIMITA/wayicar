import '../../vehicles/domain/vehicle_codes.dart';
import 'payment_operator.dart';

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
  riskRefused(
    'RISK_REFUSED',
    'Compte en cours de vérification',
    'Notre équipe doit vérifier votre compte avant de verser vos revenus. Contactez le support.',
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

/// Badge of an earning not paid out yet: « À venir » unless something holds it.
(String, StatusTone) earningBadge(String? wait) => switch (wait) {
  null || 'BOOKING_NOT_FINISHED' || 'PAYOUT_DELAY' => ('À venir', StatusTone.info),
  'DISPUTE_OPEN' => ('Litige', StatusTone.warning),
  _ => ('En attente', StatusTone.warning),
};

/// `wait` of an earning: null when it can be paid out.
String earningWaitLabel(String? wait) => wait == null ? 'Prêt à être versé' : _waitLabels[wait] ?? humanizeCode(wait);

/// Documents of MFC-06G, numbered by series (no PDF yet).
enum ReceiptType {
  payment('PAYMENT_RECEIPT', 'RP', 'Reçu de paiement'),
  refund('REFUND_RECEIPT', 'RR', 'Reçu de remboursement'),
  payoutStatement('PAYOUT_STATEMENT', 'JV', 'Justificatif de versement'),
  topUp('TOP_UP_RECEIPT', 'RW', 'Reçu de rechargement'),
  withdrawal('WITHDRAWAL_RECEIPT', 'JR', 'Justificatif de retrait'),
  clientInvoice('CLIENT_INVOICE', 'FA', 'Facture de location'),
  clientCreditNote('CLIENT_CREDIT_NOTE', 'AV', 'Avoir'),
  commissionInvoice('COMMISSION_INVOICE', 'FC', 'Facture de commission'),
  commissionCreditNote('COMMISSION_CREDIT_NOTE', 'AC', 'Avoir de commission'),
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

/// « MTN Mobile Money »: the label from [known] (the list of the API when
/// loaded), else from the default operators; an unknown code shows as is.
String operatorLabel(String? code, [List<PaymentOperator> known = PaymentOperator.fallback]) {
  if (code == null) return 'Mobile Money';
  for (final operator in [...known, ...PaymentOperator.fallback, PaymentOperator.wallet, PaymentOperator.company, PaymentOperator.card, PaymentOperator.bank]) {
    if (operator.code == code) return operator.label;
  }
  return code;
}

const _refundReasons = {
  'CANCELLATION_RENTER': 'Annulation par le locataire',
  'CANCELLATION_OWNER': 'Annulation par le propriétaire',
  'CANCELLATION_ADMIN': 'Annulation par Wayicar',
  'CHANGE': 'Modification de la réservation',
  'CHANGE_NOT_APPLIED': 'Modification non appliquée',
  'LATE_PAYMENT': 'Paiement reçu après l’échéance',
  'EXCEPTIONAL_DURING_RENTAL': 'Geste exceptionnel pendant la location',
  'EXCEPTIONAL_DISPUTE_DECISION': 'Décision de litige',
  'EXCEPTIONAL_SERVICE_ISSUE': 'Problème de service',
  'EXCEPTIONAL_GOODWILL': 'Geste commercial',
  'EXCEPTIONAL_OTHER': 'Remboursement exceptionnel',
  'DEPOSIT_RELEASE': 'Caution restituée après la location',
  'DISPUTE_DECISION': 'Caution réglée après décision de litige',
};

/// `reason` of a refund or deposit settlement (MFC-06D); « Remboursement »
/// for a reason this version does not know.
String refundReasonLabel(String reason) => _refundReasons[reason] ?? 'Remboursement';
