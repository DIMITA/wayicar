import 'package:flutter/foundation.dart';

import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../core/utils/remaining_time.dart';
import 'booking.dart';
import 'booking_codes.dart';
import 'booking_rules.dart';

enum SummaryFactKind { place, reference, deadline, warning, information, income }

/// A line under a booking of the list (Figma 12, 12b, 12c).
@immutable
class SummaryFact {
  const SummaryFact(this.kind, this.text);

  final SummaryFactKind kind;
  final String text;

  bool get isWarning => kind == SummaryFactKind.warning;

  @override
  bool operator ==(Object other) => other is SummaryFact && other.kind == kind && other.text == text;

  @override
  int get hashCode => Object.hash(kind, text);

  @override
  String toString() => '$kind: $text';
}

/// The dates as the status makes them matter: departure, return or a reminder.
String summaryPeriod(BookingSummary summary) {
  final start = bookingWallClock(summary.startAt, summary.vehicle.timezone);
  final end = bookingWallClock(summary.endAt, summary.vehicle.timezone);
  return switch (summary.status) {
    BookingStatus.inProgress => 'Retour ${formatReturn(end)}',
    BookingStatus.completed ||
    BookingStatus.disputed =>
      '${formatCompactPeriod(start, end)} · ${summary.counterpartName}',
    BookingStatus.cancelled ||
    BookingStatus.refused ||
    BookingStatus.expired =>
      'Prévue ${formatPlannedPeriod(start, end)} · ${summary.counterpartName}',
    _ => formatTimedPeriod(start, end),
  };
}

List<SummaryFact> summaryFacts(BookingSummary summary, DateTime now) => [
      ..._statusFacts(summary, now),
      if (summary.role == BookingRole.owner && _earns(summary.status) && summary.ownerPayoutAmount != null)
        SummaryFact(SummaryFactKind.income, 'Revenu prévu ${formatFcfa(summary.ownerPayoutAmount!)}'),
    ];

bool _earns(BookingStatus status) => !const [
      BookingStatus.cancelled,
      BookingStatus.refused,
      BookingStatus.expired,
    ].contains(status);

List<SummaryFact> _statusFacts(BookingSummary summary, DateTime now) {
  final isRenter = summary.role != BookingRole.owner;
  final other = summary.counterpartName;
  return switch (summary.status) {
    BookingStatus.pendingOwner => [
        SummaryFact(
          SummaryFactKind.deadline,
          isRenter
              ? '$other a jusqu’à ${_until(summary, now)} pour répondre. Vous ne payez qu’après son accord.'
              : 'Répondez à $other avant ${_until(summary, now)}, sinon la demande expire.',
        ),
      ],
    BookingStatus.pendingPayment => [
        SummaryFact(
          SummaryFactKind.deadline,
          isRenter
              ? 'À payer avant ${_until(summary, now)} pour confirmer.'
              : '$other a jusqu’à ${_until(summary, now)} pour payer.',
        ),
      ],
    BookingStatus.confirmed => [
        if (summary.vehicle.place.isNotEmpty)
          SummaryFact(SummaryFactKind.place, 'Remise à ${summary.vehicle.place}'),
        SummaryFact(SummaryFactKind.reference, 'Référence : ${summary.reference}'),
      ],
    BookingStatus.inProgress => [SummaryFact(SummaryFactKind.deadline, _progress(summary, now))],
    BookingStatus.completed => [_afterReturn(summary, now)],
    BookingStatus.disputed => const [
        SummaryFact(SummaryFactKind.warning, 'Litige en cours d’examen : la caution est gelée.'),
      ],
    BookingStatus.cancelled => [SummaryFact(SummaryFactKind.information, _cancellation(summary))],
    BookingStatus.refused => const [
        SummaryFact(SummaryFactKind.information, 'Demande refusée · rien n’a été débité'),
      ],
    BookingStatus.expired => const [
        SummaryFact(SummaryFactKind.information, 'Délai dépassé · créneau libéré'),
      ],
    BookingStatus.unknown => const [
        SummaryFact(SummaryFactKind.information, 'Mettez l’application à jour pour la suivre.'),
      ],
  };
}

String _until(BookingSummary summary, DateTime now) {
  final deadline = summary.deadlineAt;
  if (deadline == null) return 'l’échéance';
  final timezone = summary.vehicle.timezone;
  return formatUntil(bookingWallClock(deadline, timezone), bookingWallClock(now, timezone));
}

/// « Jour 2 sur 3 · 750 km inclus »
String _progress(BookingSummary summary, DateTime now) {
  final km = summary.includedKm;
  final distance = km == null ? 'kilométrage illimité' : '$km km inclus';
  if (now.isAfter(summary.endAt)) return 'Retour attendu · $distance';
  final day = (now.difference(summary.startAt).inDays + 1).clamp(1, summary.days);
  return 'Jour $day sur ${summary.days} · $distance';
}

SummaryFact _afterReturn(BookingSummary summary, DateTime now) {
  final end = summary.disputeWindowEndsAt;
  if (end == null || !end.isAfter(now)) {
    return const SummaryFact(SummaryFactKind.information, 'Location terminée');
  }
  return SummaryFact(
    SummaryFactKind.deadline,
    'Un problème ? Signalez-le sous ${formatRemaining(end.difference(now))}.',
  );
}

/// « Annulée par le propriétaire · remboursée »
String _cancellation(BookingSummary summary) {
  final by = switch (summary.cancelledBy) {
    null => 'Réservation annulée',
    final author when author == summary.role => 'Annulée par vous',
    BookingRole.owner => 'Annulée par le propriétaire',
    BookingRole.renter => 'Annulée par le locataire',
    BookingRole.admin => 'Annulée par Wayicar',
  };
  final isRefunded = summary.paidAmount > 0 && summary.refundedAmount >= summary.paidAmount;
  final refund = isRefunded
      ? ' · remboursée'
      : summary.refundedAmount > 0
          ? ' · ${formatFcfa(summary.refundedAmount)} remboursés'
          : '';
  return '$by$refund';
}
