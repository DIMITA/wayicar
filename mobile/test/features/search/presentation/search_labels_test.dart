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
}
