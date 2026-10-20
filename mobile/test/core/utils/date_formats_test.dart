import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/date_formats.dart';

void main() {
  test('formats a time the French way', () {
    expect(formatTime(DateTime(2026, 10, 19, 9, 5)), '09h05');
  });

  test('formats a short date', () {
    expect(formatShortDate(DateTime(1994, 3, 12)), '12/03/1994');
  });

  test('formats a date and time', () {
    expect(formatDateTime(DateTime(2026, 10, 19, 10, 15)), '19 oct. 2026 à 10h15');
  });

  test('formats a day with its abbreviated month', () {
    expect(formatDay(DateTime(2026, 11, 3)), '3 nov. 2026');
  });

  test('formats a month title', () {
    expect(formatMonth(2026, 11), 'Novembre 2026');
  });
}
