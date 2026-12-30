import 'package:flutter/foundation.dart';

import '../../../core/utils/date_formats.dart';
import 'booking_rules.dart';

/// Whether the vehicle can be kept until the chosen return (Figma 24).
@immutable
class ExtensionAvailability {
  const ExtensionAvailability(this.text, {required this.isFree});

  factory ExtensionAvailability.of({required DateTime endAt, required DateTime? nextBusy, String? timezone}) {
    if (nextBusy == null) return const ExtensionAvailability(_free, isFree: true);
    final busy = bookingWallClock(nextBusy, timezone);
    if (endAt.isAfter(nextBusy)) {
      return ExtensionAvailability('Le véhicule est réservé à partir du ${formatLongDay(busy)}.', isFree: false);
    }
    final lastFreeDay = DateTime(busy.year, busy.month, busy.day - 1);
    final end = bookingWallClock(endAt, timezone);
    if (lastFreeDay.isBefore(DateTime(end.year, end.month, end.day))) {
      return const ExtensionAvailability(_free, isFree: true);
    }
    return ExtensionAvailability('Le véhicule est libre jusqu’au ${formatLongDay(lastFreeDay)}.', isFree: true);
  }

  static const _free = 'Le véhicule est libre à ces dates.';

  final String text;
  final bool isFree;
}
