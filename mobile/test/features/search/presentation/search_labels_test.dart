import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/presentation/search_labels.dart';

void main() {
  test('summarises a search: place, dates, filters', () {
    final criteria = const SearchCriteria(city: 'Cotonou')
        .withPeriod(DateTime(2026, 11, 2, 9), DateTime(2026, 11, 5, 9))
        .withFilters(const SearchFilters(categories: {'SUV'}, maxPrice: 40000));

    expect(describeCriteria(criteria), 'Cotonou · 2 nov. 09h00 → 5 nov. 09h00 · 2 filtres');
    expect(describeCriteria(const SearchCriteria(city: 'Cotonou')), 'Cotonou · Dates libres');
  });

  test('a single filter is singular', () {
    expect(
      describeCriteria(const SearchCriteria(city: 'Lomé', filters: SearchFilters(instantBooking: true))),
      'Lomé · Dates libres · 1 filtre',
    );
  });

  test('explains why a vehicle cannot be booked, in renter words', () {
    expect(renterUnavailableReason('BOOKED'), 'Déjà réservé sur ces dates');
    expect(renterUnavailableReason('RENTAL_DURATION_OUT_OF_RANGE'), 'Durée hors des limites du propriétaire');
    expect(renterUnavailableReason('SOMETHING_NEW'), 'Something new');
  });

  test('dates the offline copy', () {
    expect(
      offlineCopyLabel(DateTime(2026, 10, 20, 10, 15)),
      'Hors ligne : résultats de votre dernière recherche, du 20 oct. 2026 à 10h15.',
    );
  });

  group('dates as drawn on screens 05 and 06', () {
    // Durations, not wall clocks: the phone may change to winter time that week.
    final start = DateTime(2026, 10, 24, 9);

    test('a day carries its short weekday', () {
      expect(formatWeekday(DateTime(2026, 10, 24, 9)), 'Sam. 24 oct.');
    });

    test('a period within a month says the month once', () {
      expect(formatSearchDays(start, start.add(const Duration(days: 3))), 'Sam. 24 – mar. 27 oct. · 3 jours');
    });

    test('a period over two months says both, a started day counts', () {
      expect(formatSearchDays(DateTime(2026, 10, 31, 9), DateTime(2026, 11, 1, 10)), 'Sam. 31 oct. – dim. 1 nov. · 2 jours');
    });

    test('a single day is singular', () {
      expect(formatSearchDays(start, start.add(const Duration(days: 1))), 'Sam. 24 – dim. 25 oct. · 1 jour');
    });
  });
}
