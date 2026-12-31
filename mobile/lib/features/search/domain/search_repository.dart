import '../../../core/network/result.dart';
import '../../vehicles/domain/vehicle_records.dart';
import '../../vehicles/domain/vehicle_time.dart';
import 'catalog_vehicle.dart';
import 'comparison.dart';
import 'favorites.dart';
import 'search_criteria.dart';
import 'search_results.dart';
import 'recommendation.dart';

/// Renter routes of MFC-04 (docs/api/MFC-04.md) and the public routes of
/// MFC-03 (sheet, quote, availability).
abstract interface class SearchRepository {
  Future<Result<SearchPage>> search(SearchCriteria criteria, {int page = 1, int? pageSize});

  /// The first [size] results of [criteria], kept out of the search history.
  Future<Result<SearchPage>> preview(SearchCriteria criteria, {required int size});

  Future<Result<SearchFacets>> facets(SearchCriteria criteria);

  Future<Result<MapPoints>> mapPoints(SearchCriteria criteria);

  Future<Result<CatalogVehicle>> vehicle(String id);

  Future<Result<VehicleQuote>> quote(String id, {required DateTime startAt, required DateTime endAt});

  Future<Result<PublicAvailability>> availability(String id, Period window);

  Future<Result<Comparison>> compare(List<String> ids, {DateTime? startAt, DateTime? endAt, GeoPoint? position});

  Future<Result<List<SavedSearch>>> savedSearches();

  Future<Result<SavedSearch>> saveSearch(String name, SearchCriteria criteria);

  Future<Result<void>> deleteSavedSearch(String id);

  Future<Result<List<SearchHistoryEntry>>> history();

  Future<Result<void>> clearHistory();

  Future<Result<List<FavoriteEntry>>> favorites();

  Future<Result<Set<String>>> favoriteIds();

  Future<Result<void>> addFavorite(String vehicleId);

  Future<Result<void>> removeFavorite(String vehicleId);

  /// « Véhicules pour vous » (MFC-15).
  Future<Result<List<Recommendation>>> recommendations();

  Future<Result<void>> dismissRecommendation(String vehicleId);

  /// « suv à calavi moins de 40 000 » → criteria.
  Future<Result<InterpretedSearch>> interpret(String text);
}
