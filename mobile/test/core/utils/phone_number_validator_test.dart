import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';

void main() {
  const validator = PhoneNumberValidator();

  group('PhoneNumberValidator.normalize', () {
    test('normalizes a Beninese 10-digit mobile number to E.164', () {
      expect(
        validator.normalize('01 97 12 34 56', country: UemoaCountry.bj),
        '+2290197123456',
      );
    });

    test('accepts a number already in international format', () {
      expect(
        validator.normalize('+229 01 97 12 34 56', country: UemoaCountry.bj),
        '+2290197123456',
      );
    });

    test('normalizes mobile numbers of every UEMOA country', () {
      final samples = {
        UemoaCountry.sn: ('77 123 45 67', '+221771234567'),
        UemoaCountry.ci: ('07 07 12 34 56', '+2250707123456'),
        UemoaCountry.tg: ('90 12 34 56', '+22890123456'),
        UemoaCountry.bf: ('70 12 34 56', '+22670123456'),
        UemoaCountry.ml: ('76 12 34 56', '+22376123456'),
        UemoaCountry.ne: ('96 12 34 56', '+22796123456'),
        UemoaCountry.gw: ('955 123 456', '+245955123456'),
      };
      samples.forEach((country, sample) {
        expect(validator.normalize(sample.$1, country: country), sample.$2,
            reason: country.name);
      });
    });

    test('rejects the old 8-digit Beninese format', () {
      expect(validator.normalize('97 12 34 56', country: UemoaCountry.bj), isNull);
    });

    test('rejects a landline number', () {
      expect(validator.normalize('01 21 30 12 34', country: UemoaCountry.bj), isNull);
    });

    test('rejects a number from a country outside the allowed list', () {
      expect(validator.normalize('+33 6 12 34 56 78', country: UemoaCountry.sn), isNull);
    });

    test('rejects a UEMOA number when its country is not allowed', () {
      const beninOnly = PhoneNumberValidator(allowedCountries: [UemoaCountry.bj]);
      expect(beninOnly.normalize('+221 77 123 45 67', country: UemoaCountry.bj), isNull);
    });

    test('rejects empty and garbage input', () {
      expect(validator.normalize('', country: UemoaCountry.bj), isNull);
      expect(validator.normalize('abc', country: UemoaCountry.bj), isNull);
    });
  });

  group('PhoneNumberValidator.validate', () {
    test('returns null for a valid number', () {
      expect(validator.validate('0197123456', country: UemoaCountry.bj), isNull);
    });

    test('asks for the number when empty', () {
      expect(validator.validate('  ', country: UemoaCountry.bj),
          'Saisissez votre numéro de téléphone.');
    });

    test('explains an invalid number', () {
      expect(validator.validate('123', country: UemoaCountry.bj),
          'Ce numéro de mobile n’est pas valide.');
    });
  });

  group('UemoaCountry', () {
    test('lists the eight UEMOA members with their dial codes', () {
      expect(UemoaCountry.values.map((c) => c.dialCode), [
        '+229', '+226', '+225', '+245', '+223', '+227', '+221', '+228',
      ]);
    });

    test('detects the country of an E.164 number', () {
      expect(UemoaCountry.fromE164('+2290197123456'), UemoaCountry.bj);
      expect(UemoaCountry.fromE164('+33612345678'), isNull);
    });
  });

  test('formats an E.164 number for display', () {
    expect(formatPhoneForDisplay('+2290197123456'), '+229 01 97 12 34 56');
    expect(formatPhoneForDisplay('not a phone'), 'not a phone');
  });
}
