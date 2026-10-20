import 'package:flutter/foundation.dart';

/// Vehicle times are shown in the vehicle's zone (`location.timezone`). West
/// African zones have no daylight saving, so a fixed offset is exact and
/// spares a time-zone database.
const _offsets = {
  'Africa/Porto-Novo': 1,
  'Africa/Niamey': 1,
  'Africa/Lagos': 1,
  'Africa/Douala': 1,
  'Africa/Libreville': 1,
  'Africa/Kinshasa': 1,
};

/// West African zones at UTC+0, listed so that an unknown zone is told apart.
const _utcZones = {
  'Africa/Abidjan',
  'Africa/Dakar',
  'Africa/Bamako',
  'Africa/Ouagadougou',
  'Africa/Lome',
  'Africa/Accra',
  'Africa/Conakry',
  'Africa/Bissau',
  'Africa/Banjul',
  'Africa/Freetown',
  'Africa/Monrovia',
  'Africa/Nouakchott',
  'UTC',
  'Etc/UTC',
};

Duration utcOffsetOf(String timezone) => Duration(hours: _offsets[timezone] ?? 0);

/// True when the fixed offset of [timezone] is known (no time-zone database
/// is shipped: other zones are shown in the phone time).
bool isKnownTimezone(String timezone) => _offsets.containsKey(timezone) || _utcZones.contains(timezone);

/// A half-open period `[startAt, endAt[` in UTC. [endAt] null means open-ended.
@immutable
class Period {
  const Period(this.startAt, this.endAt);

  final DateTime startAt;
  final DateTime? endAt;

  bool overlaps(DateTime start, DateTime end) =>
      startAt.isBefore(end) && (endAt == null || endAt!.isAfter(start));
}

/// UTC instant of 00:00 on [day] (calendar date) in [timezone].
DateTime localMidnightUtc(DateTime day, String timezone) =>
    DateTime.utc(day.year, day.month, day.day).subtract(utcOffsetOf(timezone));

/// UTC instant of [day] at [hour]:[minute] in [timezone].
DateTime localTimeUtc(DateTime day, int hour, int minute, String timezone) =>
    localMidnightUtc(day, timezone).add(Duration(hours: hour, minutes: minute));

/// The wall-clock time in [timezone]; only its fields are meaningful.
DateTime wallClock(DateTime instant, String timezone) => instant.toUtc().add(utcOffsetOf(timezone));

/// The calendar date (local) of [instant] in [timezone].
DateTime localDateOf(DateTime instant, String timezone) {
  final wall = wallClock(instant, timezone);
  return DateTime(wall.year, wall.month, wall.day);
}

/// Whole days from [first] to [last] included.
Period wholeDays(DateTime first, DateTime last, String timezone) => Period(
      localMidnightUtc(first, timezone),
      localMidnightUtc(DateTime(last.year, last.month, last.day + 1), timezone),
    );

/// The month [year]/[month] as an instant window for GET /calendar.
Period monthWindow(int year, int month, String timezone) => Period(
      localMidnightUtc(DateTime(year, month), timezone),
      localMidnightUtc(DateTime(year, month + 1), timezone),
    );

int daysInMonth(int year, int month) => DateTime(year, month + 1, 0).day;
