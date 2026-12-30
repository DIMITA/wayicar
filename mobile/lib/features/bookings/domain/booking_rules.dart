import 'package:flutter/foundation.dart';

import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/models/app_user.dart';
import '../../vehicles/domain/vehicle_time.dart';
import 'booking.dart';
import 'booking_codes.dart';

// Presentation rules of a booking. The API stays the judge of what is
// allowed (`actions`); these only phrase and order what it sends.

String _beforeStart(int hours) {
  if (hours % 24 != 0) return '$hours h';
  final days = hours ~/ 24;
  return '$days jour${days > 1 ? 's' : ''}';
}

/// « Jusqu’à 5 jours avant le départ : 100 % de la location remboursée ».
String tierLabel(CancellationTier tier) =>
    'Jusqu’à ${_beforeStart(tier.minHoursBeforeStart)} avant le départ : '
    '${tier.refundPercent} % de la location remboursée';

/// « Jusqu’à 24 h avant le départ. » (Figma 07), null when nothing is fully
/// refunded.
String? freeCancellationLimit(CancellationPolicy policy) {
  final hours = policy.tiers.where((tier) => tier.refundPercent == 100).map((tier) => tier.minHoursBeforeStart);
  if (hours.isEmpty) return null;
  final limit = hours.reduce((a, b) => a < b ? a : b);
  return limit == 0 ? 'Jusqu’au départ.' : 'Jusqu’à ${_shortDelay(limit)} avant le départ.';
}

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

/// One line of « Conditions d’annulation » (Figma 25).
@immutable
class CancellationCondition {
  const CancellationCondition(this.moment, this.outcome, {this.isCurrent = false});

  final String moment;
  final String outcome;

  /// Applies when cancelling now.
  final bool isCurrent;
}

/// The tiers of [policy], the earliest first, then what happens after them.
List<CancellationCondition> cancellationConditions(CancellationPolicy policy, int? hoursBeforeStart) {
  final tiers = [...policy.tiers]..sort((a, b) => b.minHoursBeforeStart.compareTo(a.minHoursBeforeStart));
  final current = hoursBeforeStart == null
      ? null
      : tiers.indexWhere((tier) => hoursBeforeStart >= tier.minHoursBeforeStart);
  return [
    for (final (index, tier) in tiers.indexed)
      CancellationCondition(
        _tierMoment(tier.minHoursBeforeStart, index == 0 ? null : tiers[index - 1].minHoursBeforeStart),
        _refundOutcome(tier.refundPercent),
        isCurrent: index == current,
      ),
    CancellationCondition(
      switch (tiers.lastOrNull?.minHoursBeforeStart) {
        null => 'À tout moment',
        0 => 'Après l’heure de départ',
        final hours => 'Moins de ${_shortDelay(hours)} avant le départ',
      },
      _refundOutcome(0),
      isCurrent: current == -1,
    ),
  ];
}

String _tierMoment(int hours, int? previousHours) {
  if (previousHours == null) return hours == 0 ? 'Avant le départ' : 'Plus de ${_shortDelay(hours)} avant le départ';
  if (hours == 0) return 'Moins de ${_shortDelay(previousHours)} avant le départ';
  return 'Entre ${_shortDelay(previousHours)} et ${_shortDelay(hours)} avant le départ';
}

/// « 24 h », « 5 jours »
String _shortDelay(int hours) => hours > 48 && hours % 24 == 0 ? '${hours ~/ 24}\u00a0jours' : '$hours\u00a0h';

String _refundOutcome(int percent) => switch (percent) {
      >= 100 => 'Location remboursée en totalité',
      <= 0 => 'Location non remboursée',
      _ => 'Location remboursée à $percent\u00a0%',
    };

/// « Départ dans 4 jours », on the clock of the vehicle.
String departureLabel(DateTime startAt, DateTime now, {String? timezone}) {
  final start = bookingWallClock(startAt, timezone);
  final today = bookingWallClock(now, timezone);
  final days = DateTime.utc(start.year, start.month, start.day)
      .difference(DateTime.utc(today.year, today.month, today.day))
      .inDays;
  return switch (days) {
    < 0 => 'Départ prévu le ${formatDay(start)}',
    0 => 'Départ aujourd’hui',
    1 => 'Départ demain',
    _ => 'Départ dans $days\u00a0jours',
  };
}

/// The deadline the current step runs against, if any.
DateTime? activeDeadline(Booking booking) => switch (booking.status) {
      BookingStatus.pendingOwner => booking.deadlines.response,
      BookingStatus.pendingPayment => booking.deadlines.payment,
      _ => null,
    };

String _at(DateTime? instant, String timezone) =>
    instant == null ? 'l’échéance' : formatDateTime(bookingWallClock(instant, timezone));

/// One sentence telling the current user where the booking stands.
String statusGuidance(Booking booking) {
  final renter = booking.role == BookingRole.renter;
  final timezone = booking.vehicle.timezone;
  final deadline = _at(activeDeadline(booking), timezone);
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
    BookingStatus.inProgress => 'Location en cours. Retour prévu le ${_at(booking.endAt, timezone)}.',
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

/// « Plein », « ¾ »… from the percentage kept by the booking (MFC-08 by quarter).
String fuelLabelOfPercent(int percent) => switch ((percent / 25).round()) {
      0 => 'Vide',
      1 => '¼',
      2 => '½',
      3 => '¾',
      _ => 'Plein',
    };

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

/// [instant] as the wall clock of the vehicle zone (only its fields are
/// meaningful); the phone time when the zone is unknown or not given.
DateTime bookingWallClock(DateTime instant, String? timezone) =>
    timezone != null && isKnownTimezone(timezone) ? wallClock(instant, timezone) : instant.toLocal();

/// « 2 nov. 2026 à 09h00 → 4 nov. 2026 à 09h00 », in the vehicle zone (the
/// phone time without [timezone]: a list item does not carry it).
String bookingPeriodLabel(DateTime startAt, DateTime endAt, {String? timezone}) =>
    '${formatDateTime(bookingWallClock(startAt, timezone))} → ${formatDateTime(bookingWallClock(endAt, timezone))}';

/// Shown when the phone is not in the vehicle zone: the times are not those
/// of its clock.
String? timezoneNotice(String timezone, {required String? city, required Duration phoneOffset}) {
  if (!isKnownTimezone(timezone)) return null;
  final offset = utcOffsetOf(timezone);
  if (offset == phoneOffset) return null;
  final utc = 'UTC${offset.isNegative ? '−' : '+'}${offset.inHours.abs()}';
  final where = city == null || city.isEmpty ? utc : '$city, $utc';
  return 'Heures à l’heure locale du véhicule ($where), différente de celle de votre téléphone.';
}

/// What still stops the check-in or check-out.
List<HandoverRequirement> unmetRequirements(List<HandoverRequirement> requirements) =>
    requirements.where((requirement) => !requirement.met).toList();
