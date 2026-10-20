import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/models/app_user.dart';
import 'booking.dart';
import 'booking_codes.dart';

// Presentation rules of a booking. The API stays the judge of what is
// allowed (`actions`); these only phrase and order what it sends.

const expiredDeadlineLabel = 'Délai dépassé';

/// « 1 h 45 min », « 12 min 05 s », « 40 s », « 2 j 3 h ».
String formatRemaining(Duration remaining) {
  if (remaining <= Duration.zero) return expiredDeadlineLabel;
  final days = remaining.inDays;
  final hours = remaining.inHours % 24;
  final minutes = remaining.inMinutes % 60;
  final seconds = (remaining.inSeconds % 60).toString().padLeft(2, '0');
  if (days > 0) return '$days j $hours h';
  if (remaining.inHours > 0) return '${remaining.inHours} h ${minutes.toString().padLeft(2, '0')} min';
  if (minutes > 0) return '$minutes min $seconds s';
  return '${remaining.inSeconds} s';
}

String _beforeStart(int hours) {
  if (hours % 24 != 0) return '$hours h';
  final days = hours ~/ 24;
  return '$days jour${days > 1 ? 's' : ''}';
}

/// « Jusqu’à 5 jours avant le départ : 100 % de la location remboursée ».
String tierLabel(CancellationTier tier) =>
    'Jusqu’à ${_beforeStart(tier.minHoursBeforeStart)} avant le départ : '
    '${tier.refundPercent} % de la location remboursée';

/// What happens after the last tier.
String policyFooter(CancellationPolicy policy) {
  final lastHours = policy.tiers.isEmpty
      ? null
      : policy.tiers.map((tier) => tier.minHoursBeforeStart).reduce((a, b) => a < b ? a : b);
  final late = lastHours == null
      ? 'La location n’est pas remboursée.'
      : 'Moins de ${_beforeStart(lastHours)} avant le départ : la location n’est pas remboursée.';
  return '$late La caution est toujours restituée.';
}

/// The deadline the current step runs against, if any.
DateTime? activeDeadline(Booking booking) => switch (booking.status) {
      BookingStatus.pendingOwner => booking.deadlines.response,
      BookingStatus.pendingPayment => booking.deadlines.payment,
      _ => null,
    };

String _at(DateTime? instant) => instant == null ? 'l’échéance' : formatDateTime(instant.toLocal());

/// One sentence telling the current user where the booking stands.
String statusGuidance(Booking booking) {
  final renter = booking.role == BookingRole.renter;
  final deadline = _at(activeDeadline(booking));
  return switch (booking.status) {
    BookingStatus.pendingOwner => renter
        ? '${booking.owner.firstName} a jusqu’au $deadline pour répondre. Vous ne payez qu’après son accord.'
        : 'Répondez avant le $deadline, sinon la demande expirera.',
    BookingStatus.pendingPayment => renter
        ? 'Payez avant le $deadline pour confirmer la réservation.'
        : '${booking.renter.firstName} a jusqu’au $deadline pour payer.',
    BookingStatus.confirmed => renter
        ? 'Réservation confirmée. L’adresse exacte et l’immatriculation sont indiquées ci-dessous.'
        : 'Réservation confirmée. Préparez le véhicule pour la remise.',
    BookingStatus.inProgress => 'Location en cours. Retour prévu le ${_at(booking.endAt)}.',
    BookingStatus.completed => 'Location terminée. La caution est restituée 48 h après le retour, sauf litige.',
    BookingStatus.disputed => 'Un litige est en cours d’examen par Wayicar : la caution est gelée.',
    BookingStatus.refused => booking.refusalReason == null
        ? 'Le propriétaire a refusé la demande.'
        : 'Le propriétaire a refusé la demande : ${RefusalReason.labelOf(booking.refusalReason!)}.',
    BookingStatus.expired => 'Délai dépassé : la réservation a expiré. Le créneau est libéré.',
    BookingStatus.cancelled => 'Réservation annulée.',
    BookingStatus.unknown => 'Mettez l’application à jour pour suivre cette réservation.',
  };
}

/// Answers available on a modification request. The booking `actions` do not
/// cover changes, so the app derives them from who asked and the status.
enum ChangeAction { accept, refuse, pay }

Set<ChangeAction> changeActionsFor(BookingChange change, BookingRole role) {
  if (role == BookingRole.admin) return const {};
  return switch (change.status) {
    ChangeStatus.pendingApproval when change.requestedBy != role => const {ChangeAction.accept, ChangeAction.refuse},
    ChangeStatus.pendingPayment when role == BookingRole.renter => const {ChangeAction.pay},
    _ => const {},
  };
}

/// The request still waiting for an answer or a payment (one at a time).
BookingChange? openChange(Booking booking) {
  for (final change in booking.changes.reversed) {
    if (change.status.isOpen) return change;
  }
  return null;
}

/// Where a Mobile Money payment stands, from the booking (or one change).
enum PaymentPhase { notExpected, toPay, awaitingConfirmation, failed, confirmed, closed }

BookingPaymentItem? latestCharge(Booking booking, {String? changeId}) {
  BookingPaymentItem? latest;
  for (final item in booking.payments.items) {
    if (item.kind != PaymentKind.charge || item.changeId != changeId) continue;
    if (latest == null || item.createdAt.isAfter(latest.createdAt)) latest = item;
  }
  return latest;
}

PaymentPhase _chargePhase(Booking booking, String? changeId) => switch (latestCharge(booking, changeId: changeId)?.status) {
      PaymentStatus.pending => PaymentPhase.awaitingConfirmation,
      PaymentStatus.failed => PaymentPhase.failed,
      _ => PaymentPhase.toPay,
    };

PaymentPhase paymentPhaseOf(Booking booking, {String? changeId}) {
  if (changeId != null) {
    final change = booking.changeById(changeId);
    return switch (change?.status) {
      ChangeStatus.pendingPayment => _chargePhase(booking, changeId),
      ChangeStatus.applied => PaymentPhase.confirmed,
      ChangeStatus.pendingApproval => PaymentPhase.notExpected,
      _ => PaymentPhase.closed,
    };
  }
  return switch (booking.status) {
    BookingStatus.pendingPayment => _chargePhase(booking, null),
    BookingStatus.pendingOwner => PaymentPhase.notExpected,
    BookingStatus.confirmed || BookingStatus.inProgress || BookingStatus.completed || BookingStatus.disputed =>
      PaymentPhase.confirmed,
    _ => PaymentPhase.closed,
  };
}

int amountToPay(Booking booking, {String? changeId}) =>
    changeId == null ? booking.price.totalAmount : booking.changeById(changeId)?.chargeAmount ?? 0;

DateTime? paymentDeadlineOf(Booking booking, {String? changeId}) =>
    changeId == null ? booking.deadlines.payment : booking.changeById(changeId)?.paymentDeadline;

/// « +35 000 FCFA à payer », « 17 500 FCFA remboursés », « Sans changement de prix ».
String changeAmountLabel(BookingChange change) {
  if (change.chargeAmount > 0) return '${formatFcfa(change.chargeAmount)} à payer';
  if (change.refundAmount > 0) return '${formatFcfa(change.refundAmount)} remboursés';
  return 'Sans changement de prix';
}

/// Check-in or check-out, seen by one party.
enum HandoverProgress { toEnter, toConfirm, waitingOther, done }

HandoverProgress handoverProgressFor(Handover? state, BookingRole role) {
  if (state == null) return HandoverProgress.toEnter;
  if (state.confirmedBy.containsAll(const {BookingRole.renter, BookingRole.owner})) return HandoverProgress.done;
  return state.confirmedBy.contains(role) ? HandoverProgress.waitingOther : HandoverProgress.toConfirm;
}

const maxMileageKm = 2000000;

String? validateMileage(String input) {
  final value = input.trim().replaceAll(RegExp(r'\s'), '');
  if (value.isEmpty) return 'Saisissez le kilométrage.';
  final mileage = int.tryParse(value);
  if (mileage == null || mileage < 0) return 'Le kilométrage doit être un nombre entier.';
  if (mileage > maxMileageKm) return 'Le kilométrage ne peut pas dépasser 2 000 000 km.';
  return null;
}

int? parseMileage(String input) => int.tryParse(input.trim().replaceAll(RegExp(r'\s'), ''));

/// What stops the user from sending a request (MFC-05A §6, `POST /bookings`).
enum BookingBlocker { identity, profile }

const _profileFieldLabels = {
  'firstName': 'prénom',
  'lastName': 'nom',
  'emailVerified': 'e-mail vérifié',
  'phone': 'téléphone',
  'birthDate': 'date de naissance',
  'address': 'adresse',
  'city': 'ville',
};

bool _blank(String? value) => value == null || value.trim().isEmpty;

/// The fields `422 PROFILE_INCOMPLETE` would name, in the API order.
List<String> missingProfileFields(AppUser user) => [
      if (_blank(user.firstName)) 'firstName',
      if (_blank(user.lastName)) 'lastName',
      if (!user.emailVerified) 'emailVerified',
      if (_blank(user.phone)) 'phone',
      if (user.birthDate == null) 'birthDate',
      if (_blank(user.address)) 'address',
      if (_blank(user.city)) 'city',
    ];

String profileFieldLabels(List<String> fields) =>
    fields.map((field) => _profileFieldLabels[field] ?? field).join(', ');

/// Profile first: the birth date must be set before the KYC file is sent,
/// it is locked afterwards (MFC-02A §6).
BookingBlocker? bookingBlocker(AppUser user) {
  if (missingProfileFields(user).isNotEmpty) return BookingBlocker.profile;
  if (!user.isIdentityVerified) return BookingBlocker.identity;
  return null;
}
