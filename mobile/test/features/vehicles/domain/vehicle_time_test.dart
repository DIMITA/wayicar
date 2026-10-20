import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_calendar.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';

import '../vehicle_fixtures.dart';

void main() {
  const porto = 'Africa/Porto-Novo';
  const dakar = 'Africa/Dakar';

  test('West African time zones have fixed offsets', () {
    expect(utcOffsetOf(porto), const Duration(hours: 1));
    expect(utcOffsetOf('Africa/Niamey'), const Duration(hours: 1));
    expect(utcOffsetOf(dakar), Duration.zero);
    expect(utcOffsetOf('UTC'), Duration.zero);
  });

  test('a local midnight in Cotonou is 23:00 UTC the day before', () {
    expect(localMidnightUtc(DateTime(2026, 11, 2), porto), DateTime.utc(2026, 11, 1, 23));
    expect(localMidnightUtc(DateTime(2026, 11, 2), dakar), DateTime.utc(2026, 11, 2));
  });

  test('an instant is shown on the vehicle wall clock', () {
    final wall = wallClock(DateTime.utc(2026, 11, 1, 23, 30), porto);
    expect([wall.year, wall.month, wall.day, wall.hour, wall.minute], [2026, 11, 2, 0, 30]);
  });

  test('a whole-day block covers [first day 00:00, last day + 1 00:00[ local', () {
    final period = wholeDays(DateTime(2026, 11, 3), DateTime(2026, 11, 4), porto);
    expect(period.startAt, DateTime.utc(2026, 11, 2, 23));
    expect(period.endAt, DateTime.utc(2026, 11, 4, 23));
  });

  test('the month window runs from local first day to next month', () {
    final window = monthWindow(2026, 11, porto);
    expect(window.startAt, DateTime.utc(2026, 10, 31, 23));
    expect(window.endAt, DateTime.utc(2026, 11, 30, 23));
  });

  group('month occupancy', () {
    test('marks every local day touched by an entry, semi-open', () {
      final calendar = VehicleCalendar.fromJson(calendarJson(entries: [
        entryJson(), // 3 and 4 November, local
        entryJson(id: 'r1', type: 'RESERVED', startAt: '2026-11-09T08:00:00.000Z', endAt: '2026-11-10T08:00:00.000Z'),
        entryJson(id: 'm1', type: 'MAINTENANCE', startAt: '2026-11-28T23:00:00.000Z', endAt: null),
      ]));

      final days = occupancyByDay(calendar.entries, 2026, 11, porto);

      expect(days.keys.where((d) => days[d] == CalendarEntryType.blocked), [3, 4]);
      expect(days[9], CalendarEntryType.reserved);
      expect(days[10], CalendarEntryType.reserved);
      expect(days[29], CalendarEntryType.maintenance);
      expect(days[30], CalendarEntryType.maintenance, reason: 'open-ended maintenance');
      expect(days[5], isNull);
    });

    test('a reservation shows over a block on the same day', () {
      final days = occupancyByDay([
        CalendarEntry.fromJson(entryJson()),
        CalendarEntry.fromJson(entryJson(id: 'r', type: 'RESERVED', startAt: '2026-11-03T10:00:00.000Z', endAt: '2026-11-03T12:00:00.000Z')),
      ], 2026, 11, porto);
      expect(days[3], CalendarEntryType.reserved);
    });
  });
}
