import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/vehicles/domain/availability_forms.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';

void main() {
  final today = DateTime(2026, 10, 20);
  const limits = VehicleLimits();

  group('block', () {
    test('accepts today onwards', () {
      expect(validateBlock(first: today, last: today, today: today, limits: limits), isNull);
    });

    test('refuses an end before the start, the past and beyond the horizon', () {
      expect(validateBlock(first: DateTime(2026, 11, 3), last: DateTime(2026, 11, 2), today: today, limits: limits),
          'La date de fin doit être postérieure à la date de début.');
      expect(validateBlock(first: DateTime(2026, 10, 1), last: DateTime(2026, 10, 19), today: today, limits: limits),
          'Cette période est déjà passée.');
      expect(validateBlock(first: DateTime(2027, 11, 1), last: DateTime(2027, 11, 2), today: today, limits: limits),
          'Le calendrier se gère sur 365 jours maximum.');
    });
  });

  group('price rule', () {
    PriceRuleDraft draft({
      PriceRuleKind kind = PriceRuleKind.seasonal,
      DateTime? start,
      DateTime? end,
      String price = '45000',
      String percent = '',
      String label = '',
    }) =>
        PriceRuleDraft(
          kind: kind,
          startDate: start ?? DateTime(2026, 12, 20),
          endDate: end ?? DateTime(2027, 1, 5),
          dailyPrice: price,
          discountPercent: percent,
          label: label,
        );

    test('a seasonal rate needs a daily price within limits', () {
      expect(validatePriceRule(draft(), limits: limits, today: today), isEmpty);
      expect(validatePriceRule(draft(price: '1000'), limits: limits, today: today)['dailyPrice'],
          'Le prix journalier doit être compris entre ${formatFcfa(5000)} et ${formatFcfa(500000)}.');
    });

    test('a promotion needs a percentage', () {
      expect(validatePriceRule(draft(kind: PriceRuleKind.promotion, percent: '0'), limits: limits, today: today)['discountPercent'],
          'La promotion doit être comprise entre 1 et 50 %.');
    });

    test('dates must be ordered and not in the past', () {
      expect(validatePriceRule(draft(start: DateTime(2027, 1, 6)), limits: limits, today: today)['endDate'],
          'La date de fin doit suivre la date de début.');
      expect(validatePriceRule(draft(start: DateTime(2026, 10, 1), end: DateTime(2026, 10, 10)), limits: limits, today: today)['endDate'],
          'Cette période est déjà passée.');
    });

    test('builds the POST body of each kind', () {
      expect(priceRulePayload(draft(label: ' Fêtes ')), {
        'kind': 'SEASONAL',
        'startDate': '2026-12-20',
        'endDate': '2027-01-05',
        'dailyPrice': 45000,
        'label': 'Fêtes',
      });
      expect(priceRulePayload(draft(kind: PriceRuleKind.promotion, percent: '15')), {
        'kind': 'PROMOTION',
        'startDate': '2026-12-20',
        'endDate': '2027-01-05',
        'discountPercent': 15,
      });
    });
  });

  group('maintenance', () {
    final now = DateTime.utc(2026, 10, 20, 10);

    test('an end date must follow the start', () {
      expect(
        validateMaintenance(startAt: now, endAt: now.subtract(const Duration(hours: 1)), description: ''),
        'La date de fin doit être postérieure à la date de début.',
      );
      expect(validateMaintenance(startAt: now, endAt: null, description: 'Moteur'), isNull);
    });

    test('limits the description', () {
      expect(validateMaintenance(startAt: now, endAt: null, description: 'x' * 1001), '1 000 caractères maximum.');
    });

    test('builds the declaration body', () {
      expect(
        maintenancePayload(type: MaintenanceType.breakdown, startAt: now, endAt: null, description: ' Moteur '),
        {'type': 'BREAKDOWN', 'startAt': '2026-10-20T10:00:00.000Z', 'description': 'Moteur'},
      );
    });
  });
}
