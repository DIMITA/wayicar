import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:wayicar/core/utils/date_formats.dart';
import 'package:wayicar/core/utils/remaining_time.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/current_rental.dart';
import 'package:wayicar/features/bookings/domain/extension_texts.dart';
import 'package:wayicar/features/bookings/presentation/extension_providers.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';

import '../booking_fixtures.dart';

Booking _booking({int? includedKm, int? extraKmPrice}) {
  final json = bookingJson(status: 'IN_PROGRESS');
  return Booking.fromJson({
    ...json,
    'quote': {...json['quote'] as Map<String, dynamic>, 'includedKm': includedKm, 'extraKmPrice': extraKmPrice},
  });
}

Handover _fuel(int percent) => Handover(mileageKm: 1, fuelLevelPercent: percent, notes: const {});

void main() {
  setUpAll(() => initializeDateFormatting('fr'));

  group('progress of a two-day rental', () {
    RentalProgress at(DateTime now) => RentalProgress.of(_booking(), now);

    test('first and second day', () {
      expect(at(DateTime.utc(2026, 11, 2, 10)).dayLabel, 'Jour 1 sur 2');
      final second = at(DateTime.utc(2026, 11, 3, 9));
      expect(second.dayLabel, 'Jour 2 sur 2');
      expect(second.fraction, 0.5);
      expect(second.remainingLabel, 'Il reste 1\u00a0j 0\u00a0h');
    });

    test('late: the bar is full and the day does not run on', () {
      final late = at(DateTime.utc(2026, 11, 6));
      expect([late.dayLabel, late.fraction, late.remainingLabel], ['Jour 2 sur 2', 1, 'Retour attendu']);
    });

    test('handed over early: nothing negative', () {
      final early = at(DateTime.utc(2026, 11, 2, 8));
      expect([early.dayLabel, early.fraction], ['Jour 1 sur 2', 0]);
    });
  });

  test('rounded remaining time', () {
    expect(formatRemainingRound(const Duration(hours: 30)), '1\u00a0j 6\u00a0h');
    expect(formatRemainingRound(const Duration(hours: 5, minutes: 50)), '5\u00a0h');
    expect(formatRemainingRound(const Duration(minutes: 40)), '40\u00a0min');
  });

  test('fuel reminder', () {
    expect(fuelReminder(_fuel(100)), 'Rendre le véhicule avec le plein, comme au départ.');
    expect(fuelReminder(_fuel(50)), contains('qu’au départ : '));
    expect(fuelReminder(null), contains('même niveau'));
  });

  test('mileage reminder', () {
    expect(mileageReminder(_booking()), 'Kilométrage illimité.');
    expect(mileageReminder(_booking(includedKm: 750)), '750\u00a0km inclus.');
    expect(mileageReminder(_booking(includedKm: 750, extraKmPrice: 150)), '750\u00a0km inclus, puis 150\u00a0FCFA par km.');
  });

  group('extension', () {
    ExtensionAvailability until(DateTime end, DateTime? busy) =>
        ExtensionAvailability.of(endAt: end, nextBusy: busy, timezone: 'Africa/Porto-Novo');
    final busy = DateTime.utc(2026, 11, 7, 8);

    test('free until the day before the next booking', () {
      expect(until(DateTime.utc(2026, 10, 28, 17), busy).text, 'Le véhicule est libre jusqu’au 6 novembre.');
    });

    test('free up to the very morning', () {
      final sameDay = until(DateTime.utc(2026, 11, 7, 7), busy);
      expect([sameDay.text, sameDay.isFree], ['Le véhicule est libre à ces dates.', true]);
    });

    test('taken', () {
      final taken = until(DateTime.utc(2026, 11, 7, 9), busy);
      expect([taken.text, taken.isFree], ['Le véhicule est réservé à partir du 7 novembre.', false]);
    });

    test('the current rental is not the next one', () {
      final from = DateTime.utc(2026, 11, 4);
      expect(nextBusyStart([Period(DateTime.utc(2026, 11, 2), from), Period(busy, null)], from), busy);
      expect(nextBusyStart([Period(DateTime.utc(2026, 11, 2), from)], from), isNull);
    });
  });

  test('long periods', () {
    expect(formatLongPeriod(DateTime(2026, 10, 14), DateTime(2026, 10, 16)), 'du 14 au 16 octobre');
    expect(formatLongPeriod(DateTime(2026, 10, 30), DateTime(2026, 11, 2)), 'du 30 octobre au 2 novembre');
  });
}
