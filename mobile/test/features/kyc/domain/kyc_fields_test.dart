import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/kyc/domain/kyc_fields.dart';

final _today = DateTime(2026, 10, 20);

Map<String, String> _identity([Map<String, String> overrides = const {}]) => {
      KycFields.kind: 'NATIONAL_ID',
      KycFields.documentNumber: 'BJ123456',
      KycFields.issuingCountry: 'BJ',
      KycFields.firstName: 'Awa',
      KycFields.lastName: 'Koné',
      KycFields.birthDate: '1990-04-12',
      KycFields.expiryDate: '2032-02-28',
      ...overrides,
    };

Map<String, String> _licence([Map<String, String> overrides = const {}]) => {
      KycFields.documentNumber: 'P-889900',
      KycFields.issuingCountry: 'BJ',
      KycFields.firstName: 'Awa',
      KycFields.lastName: 'Koné',
      KycFields.issueDate: '2020-01-10',
      KycFields.expiryDate: '2030-01-09',
      KycFields.categories: 'B',
      ...overrides,
    };

void main() {
  group('identity fields', () {
    test('accepts a complete national ID', () {
      expect(validateIdentityFields(_identity(), today: _today), isEmpty);
    });

    test('requires the kind, the number, the names and the dates', () {
      final errors = validateIdentityFields({}, today: _today);

      expect(errors.keys, containsAll([
        KycFields.kind,
        KycFields.documentNumber,
        KycFields.issuingCountry,
        KycFields.firstName,
        KycFields.lastName,
        KycFields.birthDate,
        KycFields.expiryDate,
      ]));
    });

    test('rejects a malformed document number like the server', () {
      final errors = validateIdentityFields(_identity({KycFields.documentNumber: 'A#'}), today: _today);
      expect(errors[KycFields.documentNumber],
          'Le numéro du document doit contenir de 3 à 30 lettres ou chiffres.');
    });

    test('rejects an expired document', () {
      final errors = validateIdentityFields(_identity({KycFields.expiryDate: '2026-10-19'}), today: _today);
      expect(errors[KycFields.expiryDate],
          'Ce document est expiré. Envoyez un document en cours de validité.');
    });

    test('accepts a document expiring today', () {
      expect(validateIdentityFields(_identity({KycFields.expiryDate: '2026-10-20'}), today: _today), isEmpty);
    });

    test('rejects an issue date after the expiry or in the future', () {
      const message = 'Les dates du document sont incohérentes. '
          'Vérifiez les dates de délivrance et d’expiration.';
      expect(
        validateIdentityFields(_identity({KycFields.issueDate: '2027-01-01'}), today: _today)[KycFields.issueDate],
        message,
      );
    });

    test('limits the issuing authority to 150 characters', () {
      final errors = validateIdentityFields(
        _identity({KycFields.issuingAuthority: 'x' * 151}),
        today: _today,
      );
      expect(errors[KycFields.issuingAuthority], '150 caractères maximum.');
    });
  });

  group('driving licence fields', () {
    test('accepts a category B licence', () {
      expect(validateLicenceFields(_licence(), today: _today), isEmpty);
    });

    test('requires the issue date', () {
      final fields = _licence()..remove(KycFields.issueDate);
      expect(validateLicenceFields(fields, today: _today).keys, [KycFields.issueDate]);
    });

    test('the categories accepted come from the API', () {
      expect(
        validateLicenceFields(_licence({KycFields.categories: 'BE'}), today: _today, acceptedCategories: {'B', 'BE'}),
        isEmpty,
      );
      expect(
        validateLicenceFields(_licence({KycFields.categories: 'A'}), today: _today, acceptedCategories: {'B', 'BE'})[
            KycFields.categories],
        'Votre permis doit comporter l’une des catégories B ou BE pour louer une voiture.',
      );
    });

    test('requires at least one category, including B', () {
      expect(
        validateLicenceFields(_licence({KycFields.categories: ''}), today: _today)[KycFields.categories],
        'Indiquez au moins une catégorie de permis.',
      );
      expect(
        validateLicenceFields(_licence({KycFields.categories: 'A'}), today: _today)[KycFields.categories],
        'Votre permis doit comporter la catégorie B pour louer une voiture.',
      );
    });
  });

  test('normalizes the values sent to the API', () {
    final fields = normalizeFields({
      KycFields.documentNumber: ' bj 12-34 ',
      KycFields.firstName: ' Awa ',
      KycFields.issuingAuthority: '   ',
    });

    expect(fields, {KycFields.documentNumber: 'BJ 12-34', KycFields.firstName: 'Awa'});
  });

  test('parses and joins licence categories', () {
    expect(parseCategories(' a, B ,,c '), {'A', 'B', 'C'});
    expect(joinCategories({'B', 'A'}), 'A,B');
  });

  group('appeal message', () {
    test('needs 10 to 1 000 characters', () {
      const message = 'Expliquez votre recours en 10 à 1 000 caractères.';
      expect(validateAppealMessage('Trop court'), isNull);
      expect(validateAppealMessage(' court '), message);
      expect(validateAppealMessage('x' * 1001), message);
    });
  });
}
