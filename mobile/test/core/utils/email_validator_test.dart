import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/email_validator.dart';

void main() {
  test('accepts common addresses', () {
    expect(validateEmail('awa@example.com'), isNull);
    expect(validateEmail(' awa.diallo+loc@mail.example.bj '), isNull);
  });

  test('asks for the address when empty', () {
    expect(validateEmail(''), 'Saisissez votre adresse e-mail.');
  });

  test('rejects malformed addresses', () {
    for (final value in ['awa', 'awa@', '@example.com', 'awa@example', 'a b@example.com']) {
      expect(validateEmail(value), 'Cette adresse e-mail n’est pas valide.', reason: value);
    }
  });

  test('normalizes by trimming and lowercasing', () {
    expect(normalizeEmail('  Awa@Example.COM '), 'awa@example.com');
  });
}
