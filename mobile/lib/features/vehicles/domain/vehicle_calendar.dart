import 'package:flutter/foundation.dart';

import 'vehicle.dart';
import 'vehicle_codes.dart';
import 'vehicle_time.dart';

@immutable
class CalendarEntry {
  const CalendarEntry({
    required this.id,
    required this.type,
    required this.startAt,
    required this.endAt,
    this.note,
    this.maintenanceType,
  });

  factory CalendarEntry.fromJson(Map<String, dynamic> json) => CalendarEntry(
        id: json['id'] as String,
        type: CalendarEntryType.fromApi(json['type']),
        startAt: parseInstant(json['startAt'])!,
        endAt: parseInstant(json['endAt']),
        note: json['note'] as String?,
        maintenanceType: json['maintenanceType'] == null ? null : MaintenanceType.fromApi(json['maintenanceType']),
      );

  final String id;
  final CalendarEntryType type;
  final DateTime startAt;

  /// Null for an immobilisation without end date.
  final DateTime? endAt;
  final String? note;
  final MaintenanceType? maintenanceType;

  Period get period => Period(startAt, endAt);
}

/// GET /me/vehicles/:id/calendar.
@immutable
class VehicleCalendar {
  const VehicleCalendar({required this.entries, required this.unavailableReasons});

  factory VehicleCalendar.fromJson(Map<String, dynamic> json) => VehicleCalendar(
        entries: ((json['entries'] as List?) ?? const [])
            .map((item) => CalendarEntry.fromJson(item as Map<String, dynamic>))
            .toList()
          ..sort((a, b) => a.startAt.compareTo(b.startAt)),
        unavailableReasons: ((json['unavailableReasons'] as List?) ?? const []).map((r) => r.toString()).toList(),
      );

  final List<CalendarEntry> entries;

  /// Why the vehicle cannot be booked at all (not published, documents…).
  final List<String> unavailableReasons;
}

/// Day of month → the most important entry type covering it (reserved first).
Map<int, CalendarEntryType> occupancyByDay(List<CalendarEntry> entries, int year, int month, String timezone) {
  final days = <int, CalendarEntryType>{};
  for (var day = 1; day <= daysInMonth(year, month); day++) {
    final start = localMidnightUtc(DateTime(year, month, day), timezone);
    final end = localMidnightUtc(DateTime(year, month, day + 1), timezone);
    for (final entry in entries) {
      if (!entry.period.overlaps(start, end)) continue;
      final current = days[day];
      if (current == null || entry.type.index < current.index) days[day] = entry.type;
    }
  }
  return days;
}

/// What fills a day of the owner calendar, the most important first.
enum DayState {
  reserved('Réservé', 'Réservé'),
  requested('demande en attente', 'Demande en attente'),
  blocked('Bloqué', 'Bloqué par vous'),
  maintenance('Maintenance', 'Maintenance');

  const DayState(this.label, this.legend);

  final String label;
  final String legend;
}

/// Day of month → its state. A request is not in the calendar of the API: a
/// vehicle stays bookable until the owner accepts.
Map<int, DayState> dayStates({
  required List<CalendarEntry> entries,
  required List<Period> requested,
  required int year,
  required int month,
  required String timezone,
}) {
  final occupied = occupancyByDay(entries, year, month, timezone);
  final days = <int, DayState>{};
  for (var day = 1; day <= daysInMonth(year, month); day++) {
    final state = _dayState(
      occupied[day],
      requested,
      localMidnightUtc(DateTime(year, month, day), timezone),
      localMidnightUtc(DateTime(year, month, day + 1), timezone),
    );
    if (state != null) days[day] = state;
  }
  return days;
}
DayState? _dayState(CalendarEntryType? entry, List<Period> requested, DateTime start, DateTime end) => switch (entry) {
      CalendarEntryType.reserved => DayState.reserved,
      _ when requested.any((period) => period.overlaps(start, end)) => DayState.requested,
      CalendarEntryType.blocked => DayState.blocked,
      CalendarEntryType.maintenance => DayState.maintenance,
      null => null,
    };
