import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';

const _thin = ' ';
const _nbsp = ' ';

void main() {
  group('formatFcfa', () {
    test('groups thousands with a narrow non-breaking space', () {
      expect(formatFcfa(35000), '35${_thin}000${_nbsp}FCFA');
    });

    test('formats millions', () {
      expect(formatFcfa(1250000), '1${_thin}250${_thin}000${_nbsp}FCFA');
    });

    test('formats amounts below one thousand without separator', () {
      expect(formatFcfa(0), '0${_nbsp}FCFA');
      expect(formatFcfa(950), '950${_nbsp}FCFA');
    });

    test('keeps the sign of negative amounts', () {
      expect(formatFcfa(-35000), '-35${_thin}000${_nbsp}FCFA');
    });

    test('never contains a breakable space', () {
      expect(formatFcfa(123456789).contains(' '), isFalse);
    });
  });

  test('the short price of the map markers says F', () {
    expect(formatShortFcfa(35000), formatFcfa(35000).replaceAll('FCFA', 'F'));
  });
}
