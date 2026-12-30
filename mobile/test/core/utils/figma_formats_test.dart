import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:wayicar/core/utils/date_formats.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/core/utils/remaining_time.dart';

void main() {
  setUpAll(() => initializeDateFormatting('fr'));

  test('weekday and time', () {
    expect(formatWeekdayTime(DateTime(2026, 10, 24, 9)), 'Samedi 24 octobre · 09:00');
  });

  test('compact period, within a month and across two', () {
    expect(formatCompactPeriod(DateTime(2026, 10, 24), DateTime(2026, 10, 27)), '24 → 27 oct.');
    expect(formatCompactPeriod(DateTime(2026, 10, 30), DateTime(2026, 11, 2)), '30 oct. → 2 nov.');
  });

  test('a deadline names its day when it is not today', () {
    final now = DateTime(2026, 10, 24, 22);
    expect(formatUntil(DateTime(2026, 10, 24, 23, 30), now), '23:30');
    expect(formatUntil(DateTime(2026, 10, 25, 0, 30), now), '25 oct. à 00:30');
  });

  test('short remaining time', () {
    expect(formatRemainingShort(const Duration(hours: 9, minutes: 58)), '9\u00a0h 58');
    expect(formatRemainingShort(const Duration(minutes: 4, seconds: 32)), '4:32');
    expect(formatRemainingShort(Duration.zero), expiredDeadlineLabel);
  });

  test('national phone number', () {
    expect(formatNationalPhone('+2290197123456'), '01 97 12 34 56');
  });
}
