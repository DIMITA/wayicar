import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/identifier.dart';

void main() {
  test('lower-cases an email', () {
    expect(normalizeIdentifier(' Awa@Example.com '), 'awa@example.com');
  });

  test('turns a local phone into E.164', () {
    expect(normalizeIdentifier('01 97 12 34 56'), '+2290197123456');
  });

  test('keeps an international phone of another UEMOA country', () {
    expect(normalizeIdentifier('+221 77 123 45 67'), '+221771234567');
  });

  test('sends unknown input as typed, trimmed', () {
    expect(normalizeIdentifier(' awa '), 'awa');
  });

  test('requires a value', () {
    expect(validateIdentifier(' '), 'Saisissez votre téléphone ou votre adresse e-mail.');
    expect(validateIdentifier('x'), isNull);
  });
}
