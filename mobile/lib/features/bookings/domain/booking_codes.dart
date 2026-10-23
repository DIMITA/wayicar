import '../../vehicles/domain/vehicle_codes.dart';

/// Life cycle of a booking (docs/api/MFC-05.md « Cycle de vie »).
enum BookingStatus {
  pendingOwner('PENDING_OWNER', 'En attente du propriétaire', StatusTone.warning),
  pendingPayment('PENDING_PAYMENT', 'En attente de paiement', StatusTone.warning),
  confirmed('CONFIRMED', 'Confirmée', StatusTone.success),
  inProgress('IN_PROGRESS', 'En cours', StatusTone.info),
  completed('COMPLETED', 'Terminée', StatusTone.neutral),
  disputed('DISPUTED', 'Litige en cours', StatusTone.danger),
  refused('REFUSED', 'Refusée', StatusTone.neutral),
  expired('EXPIRED', 'Expirée', StatusTone.neutral),
  cancelled('CANCELLED', 'Annulée', StatusTone.neutral),

  /// A status added by the API after this version of the app.
  unknown('', 'Statut inconnu', StatusTone.neutral);

  const BookingStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static BookingStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

/// Who the current user is on a booking.
enum BookingRole {
  renter('RENTER', 'Locataire'),
  owner('OWNER', 'Propriétaire'),
  admin('ADMIN', 'Wayicar');

  const BookingRole(this.apiName, this.label);

  final String apiName;
  final String label;

  static BookingRole? fromApi(Object? value) {
    for (final role in values) {
      if (role.apiName == value) return role;
    }
    return null;
  }
}

/// `actions` of a booking view: the buttons the app shows.
enum BookingAction {
  accept('ACCEPT'),
  refuse('REFUSE'),
  pay('PAY'),
  cancel('CANCEL'),
  requestChange('REQUEST_CHANGE'),
  checkIn('CHECK_IN'),
  checkOut('CHECK_OUT'),
  openDispute('OPEN_DISPUTE');

  const BookingAction(this.apiName);

  final String apiName;

  static BookingAction? fromApi(Object? value) {
    for (final action in values) {
      if (action.apiName == value) return action;
    }
    return null;
  }
}

/// Filters of « Mes réservations », as lists of API statuses.
enum BookingStatusGroup {
  all('Toutes', []),
  toHandle('À traiter', [BookingStatus.pendingOwner, BookingStatus.pendingPayment]),
  upcoming('À venir', [BookingStatus.confirmed]),
  ongoing('En cours', [BookingStatus.inProgress]),
  past('Terminées', [BookingStatus.completed, BookingStatus.disputed]),
  closed('Annulées', [BookingStatus.cancelled, BookingStatus.refused, BookingStatus.expired]);

  const BookingStatusGroup(this.label, this.statuses);

  final String label;
  final List<BookingStatus> statuses;
}

/// `actions` of a modification request, for the current user (MFC-05C).
enum ChangeAction {
  accept('ACCEPT'),
  refuse('REFUSE'),
  pay('PAY'),
  withdraw('WITHDRAW');

  const ChangeAction(this.apiName);

  final String apiName;

  static ChangeAction? fromApi(Object? value) {
    for (final action in values) {
      if (action.apiName == value) return action;
    }
    return null;
  }
}

/// `deadlineKind` of a list item: what makes the booking expire if nobody acts.
enum DeadlineKind {
  ownerResponse('OWNER_RESPONSE'),
  payment('PAYMENT');

  const DeadlineKind(this.apiName);

  final String apiName;

  static DeadlineKind? fromApi(Object? value) {
    for (final kind in values) {
      if (kind.apiName == value) return kind;
    }
    return null;
  }
}

enum ChangeKind {
  modification('MODIFICATION', 'Modification'),
  extension('EXTENSION', 'Prolongation');

  const ChangeKind(this.apiName, this.label);

  final String apiName;
  final String label;

  static ChangeKind fromApi(Object? value) => value == modification.apiName ? modification : extension;
}

enum ChangeStatus {
  pendingApproval('PENDING_APPROVAL', 'En attente de réponse', StatusTone.warning),
  pendingPayment('PENDING_PAYMENT', 'Supplément à payer', StatusTone.warning),
  applied('APPLIED', 'Appliquée', StatusTone.success),
  refused('REFUSED', 'Refusée', StatusTone.neutral),
  expired('EXPIRED', 'Expirée', StatusTone.neutral),
  cancelled('CANCELLED', 'Annulée', StatusTone.neutral),
  unknown('', 'Statut inconnu', StatusTone.neutral);

  const ChangeStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  bool get isOpen => this == pendingApproval || this == pendingPayment;

  static ChangeStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

enum PaymentKind {
  charge('CHARGE'),
  refund('REFUND'),
  depositSettlement('DEPOSIT_SETTLEMENT'),
  unknown('');

  const PaymentKind(this.apiName);

  final String apiName;

  static PaymentKind fromApi(Object? value) =>
      values.firstWhere((kind) => kind != unknown && kind.apiName == value, orElse: () => unknown);
}

enum PaymentStatus {
  pending('PENDING'),
  succeeded('SUCCEEDED'),
  failed('FAILED'),
  cancelled('CANCELLED'),
  unknown('');

  const PaymentStatus(this.apiName);

  final String apiName;

  static PaymentStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

enum PriceLineKind {
  rental('RENTAL', 'Location'),
  options('OPTIONS', 'Options'),
  serviceFee('SERVICE_FEE', 'Frais de service'),
  deposit('DEPOSIT', 'Caution'),
  unknown('', 'Autre');

  const PriceLineKind(this.apiName, this.label);

  final String apiName;
  final String label;

  static PriceLineKind fromApi(Object? value) =>
      values.firstWhere((kind) => kind != unknown && kind.apiName == value, orElse: () => unknown);
}

/// Reasons offered to the owner who refuses (MFC-05B).
enum RefusalReason {
  vehicleUnavailable('VEHICLE_UNAVAILABLE', 'Véhicule indisponible'),
  datesNotSuitable('DATES_NOT_SUITABLE', 'Dates qui ne conviennent pas'),
  renterProfile('RENTER_PROFILE', 'Profil du locataire'),
  other('OTHER', 'Autre motif');

  const RefusalReason(this.apiName, this.label);

  final String apiName;
  final String label;

  static String labelOf(String code) {
    for (final reason in values) {
      if (reason.apiName == code) return reason.label;
    }
    return humanizeCode(code);
  }
}

/// Reasons of `POST /bookings/:id/cancel`, each offered to the party it fits.
enum CancellationReason {
  changeOfPlans('CHANGE_OF_PLANS', 'Changement de programme', renter: true),
  foundAnotherVehicle('FOUND_ANOTHER_VEHICLE', 'J’ai trouvé un autre véhicule', renter: true),
  vehicleUnavailable('VEHICLE_UNAVAILABLE', 'Véhicule indisponible', owner: true),
  vehicleDamaged('VEHICLE_DAMAGED', 'Véhicule endommagé', owner: true),
  renterUnreachable('RENTER_UNREACHABLE', 'Locataire injoignable', owner: true),
  forceMajeure('FORCE_MAJEURE', 'Cas de force majeure', renter: true, owner: true),
  other('OTHER', 'Autre motif', renter: true, owner: true);

  const CancellationReason(this.apiName, this.label, {this.renter = false, this.owner = false});

  final String apiName;
  final String label;
  final bool renter;
  final bool owner;

  static List<CancellationReason> forRole(BookingRole role) =>
      values.where((reason) => role == BookingRole.owner ? reason.owner : reason.renter).toList();
}

/// Kinds of dispute of MFC-11A §4 (`disputes.categories`).
enum DisputeReason {
  damage('DAMAGE', 'Dommages sur le véhicule'),
  lateReturn('LATE_RETURN', 'Retard de restitution'),
  notAsDescribed('NOT_AS_DESCRIBED', 'Véhicule non conforme à l’annonce'),
  noShow('NO_SHOW', 'Annulation ou absence au rendez-vous'),
  payment('PAYMENT', 'Paiement ou caution'),
  behaviour('BEHAVIOUR', 'Comportement inapproprié'),
  fraud('FRAUD', 'Fraude ou usurpation'),
  other('OTHER', 'Autre problème');

  const DisputeReason(this.apiName, this.label);

  final String apiName;
  final String label;
}

const _policyLabels = {'FLEXIBLE': 'Flexible', 'MODERATE': 'Modérée', 'STRICT': 'Stricte'};

String cancellationPolicyLabel(String code) => _policyLabels[code] ?? humanizeCode(code);

const _depositLabels = {
  'HELD': 'Conservée pendant la location',
  'RELEASE_REQUESTED': 'Restitution en cours',
  'SETTLEMENT_REQUESTED': 'Retenue en cours de traitement',
  'REFUNDED': 'Restituée',
};

String depositStatusLabel(String code) => _depositLabels[code] ?? humanizeCode(code);

const _eventLabels = {
  'CREATED': 'Demande envoyée',
  'ACCEPT': 'Demande acceptée',
  'REFUSE': 'Demande refusée',
  'EXPIRE': 'Délai dépassé',
  'PAYMENT_REQUESTED': 'Paiement lancé',
  'PAYMENT_SUCCEEDED': 'Paiement reçu',
  'PAYMENT_FAILED': 'Paiement refusé',
  'CONFIRM_PAYMENT': 'Réservation confirmée',
  'CANCEL': 'Réservation annulée',
  'CHANGE_REQUESTED': 'Modification demandée',
  'CHANGE_ACCEPTED': 'Modification acceptée',
  'CHANGE_REFUSED': 'Modification refusée',
  'CHANGE_PAYMENT_REQUESTED': 'Supplément demandé',
  'CHANGE_APPLIED': 'Modification appliquée',
  'CHANGE_EXPIRED': 'Modification expirée',
  'CHANGE_CANCELLED': 'Modification annulée',
  'CHECK_IN_SUBMITTED': 'Relevés de départ saisis',
  'START': 'Location démarrée',
  'CHECK_OUT_SUBMITTED': 'Relevés de retour saisis',
  'COMPLETE': 'Location terminée',
  'LATE_RETURN': 'Retard de restitution',
  'OPEN_DISPUTE': 'Litige ouvert',
  'RESOLVE_DISPUTE': 'Litige résolu',
  'DEPOSIT_RELEASE_REQUESTED': 'Restitution de la caution demandée',
  'REFUND_COMPLETED': 'Remboursement effectué',
  'DEPOSIT_SETTLED': 'Caution soldée',
};

String bookingEventLabel(String type) => _eventLabels[type] ?? humanizeCode(type);
