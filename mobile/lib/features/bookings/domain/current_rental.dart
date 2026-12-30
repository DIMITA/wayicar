import 'package:flutter/foundation.dart';

import '../../../core/utils/fcfa_formatter.dart';
import '../../../core/utils/remaining_time.dart';
import 'booking.dart';
import 'booking_rules.dart';

/// Where a rental stands at a given moment (Figma 21).
@immutable
class RentalProgress {
  const RentalProgress({required this.day, required this.days, required this.fraction, required this.remaining});

  factory RentalProgress.of(Booking booking, DateTime now) {
    final elapsed = now.difference(booking.startAt);
    final total = booking.endAt.difference(booking.startAt);
    return RentalProgress(
      day: booking.days == 0 ? 0 : (elapsed.inDays + 1).clamp(1, booking.days),
      days: booking.days,
      fraction: total <= Duration.zero ? 1 : (elapsed.inSeconds / total.inSeconds).clamp(0, 1).toDouble(),
      remaining: booking.endAt.difference(now),
    );
  }

  final int day;
  final int days;
  final double fraction;
  final Duration remaining;

  bool get isLate => remaining <= Duration.zero;

  String get dayLabel => 'Jour $day sur $days';

  String get remainingLabel => isLate ? 'Retour attendu' : 'Il reste ${formatRemainingRound(remaining)}';
}

/// « Rendre le véhicule avec le plein, comme au départ. »
String fuelReminder(Handover? checkIn) {
  final level = checkIn?.fuelLevelPercent;
  if (level == null) return 'Rendre le véhicule avec le même niveau de carburant qu’au départ.';
  if (level >= 100) return 'Rendre le véhicule avec le plein, comme au départ.';
  return 'Rendre le véhicule au même niveau de carburant qu’au départ : ${fuelLabelOfPercent(level)}.';
}

/// « 750 km inclus, puis 150 FCFA par km. »
String mileageReminder(Booking booking) {
  final included = booking.includedKm;
  if (included == null) return 'Kilométrage illimité.';
  final extra = booking.extraKmPrice;
  if (extra == null || extra == 0) return '$included\u00a0km inclus.';
  return '$included\u00a0km inclus, puis ${formatFcfa(extra)} par km.';
}
