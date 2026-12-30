import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/vehicles/domain/photo_slots.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_calendar.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';

import '../vehicle_fixtures.dart';

void main() {
  test('les vues manquantes suivent l’ordre du dessin', () {
    expect(missingSlots([PhotoAngle.front, PhotoAngle.rear, null]), [
      PhotoAngle.left,
      PhotoAngle.right,
      PhotoAngle.interiorFront,
      PhotoAngle.dashboard,
    ]);
  });

  test('la première photo est la principale, les autres portent leur vue', () {
    final photo = VehiclePhoto.fromJson(photoJson(angle: 'LEFT'));
    expect(photoCaption(photo, isMain: true), 'Principale');
    expect(photoCaption(photo, isMain: false), 'Côté gauche');
  });

  test('photos manquantes', () {
    expect(missingPhotosLabel(2, 6), 'Encore 4 photos pour continuer');
    expect(missingPhotosLabel(5, 6), 'Encore 1 photo pour continuer');
    expect(missingPhotosLabel(6, 6), isNull);
  });

  test('un jour réservé passe avant une demande, une demande avant un blocage', () {
    CalendarEntry entry(String type, int day) => CalendarEntry(
          id: '$day',
          type: CalendarEntryType.fromApi(type),
          startAt: DateTime.utc(2026, 11, day),
          endAt: DateTime.utc(2026, 11, day + 1),
        );
    final days = dayStates(
      entries: [entry('RESERVED', 7), entry('BLOCKED', 8), entry('BLOCKED', 14)],
      requested: [Period(DateTime.utc(2026, 11, 7, 8), DateTime.utc(2026, 11, 9, 8))],
      year: 2026,
      month: 11,
      timezone: 'UTC',
    );
    expect(days, {
      7: DayState.reserved,
      8: DayState.requested,
      9: DayState.requested,
      14: DayState.blocked,
    });
  });
}
