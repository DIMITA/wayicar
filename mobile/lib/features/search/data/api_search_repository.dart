import 'package:dio/dio.dart';

import '../../../core/network/auth_interceptor.dart';
import '../../../core/network/result.dart';
import '../../vehicles/domain/vehicle_records.dart';
import '../../vehicles/domain/vehicle_time.dart';
import '../domain/catalog_vehicle.dart';
import '../domain/comparison.dart';
import '../domain/favorites.dart';
import '../domain/search_criteria.dart';
import '../domain/search_repository.dart';
import '../domain/search_results.dart';
import '../domain/recommendation.dart';

class ApiSearchRepository implements SearchRepository {
  ApiSearchRepository({required this._dio});

  final Dio _dio;

  static String _iso(DateTime instant) => instant.toUtc().toIso8601String();

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  static List<T> _list<T>(Object? data, T Function(Map<String, dynamic>) parse) =>
      ((data as List?) ?? const []).map((item) => parse(item as Map<String, dynamic>)).toList();

  Future<Result<T>> _get<T>(
    String path,
    T Function(Object? data) parse, {
    Map<String, dynamic>? query,
    Options? options,
  }) =>
      guardApi(() async => parse((await _dio.get<dynamic>(path, queryParameters: query, options: options)).data));

  Future<Result<void>> _send(Future<Response<dynamic>> Function() request) => guardApi(() async {
        await request();
      });

  @override
  Future<Result<SearchPage>> search(SearchCriteria criteria, {int page = 1, int? pageSize}) => _get(
        '/search/vehicles',
        (data) => SearchPage.fromJson(_map(data)),
        query: {...criteria.toQuery(), 'page': '$page', 'pageSize': ?pageSize?.toString()},
      );

  /// The API records the searches of a session: this one has none.
  @override
  Future<Result<SearchPage>> preview(SearchCriteria criteria, {required int size}) => _get(
        '/search/vehicles',
        (data) => SearchPage.fromJson(_map(data)),
        query: {...criteria.toQuery(), 'page': '1', 'pageSize': '$size'},
        options: Options(extra: AuthInterceptor.anonymous),
      );

  @override
  Future<Result<SearchFacets>> facets(SearchCriteria criteria) =>
      _get('/search/vehicles/facets', (data) => SearchFacets.fromJson(_map(data)), query: criteria.toQuery());

  @override
  Future<Result<MapPoints>> mapPoints(SearchCriteria criteria) =>
      _get('/search/vehicles/map', (data) => MapPoints.fromJson(_map(data)), query: criteria.toQuery());

  @override
  Future<Result<CatalogVehicle>> vehicle(String id) =>
      _get('/vehicles/$id', (data) => CatalogVehicle.fromJson(_map(data)));

  @override
  Future<Result<VehicleQuote>> quote(String id, {required DateTime startAt, required DateTime endAt}) => _get(
        '/vehicles/$id/quote',
        (data) => VehicleQuote.fromJson(_map(data)),
        query: {'startAt': _iso(startAt), 'endAt': _iso(endAt)},
      );

  @override
  Future<Result<PublicAvailability>> availability(String id, Period window) => _get(
        '/vehicles/$id/availability',
        (data) => PublicAvailability.fromJson(_map(data)),
        query: {'from': _iso(window.startAt), 'to': _iso(window.endAt!)},
      );

  @override
  Future<Result<Comparison>> compare(List<String> ids, {DateTime? startAt, DateTime? endAt, GeoPoint? position}) =>
      _get(
        '/search/compare',
        (data) => Comparison.fromJson(_map(data)),
        query: {
          'ids': ids.join(','),
          if (startAt != null && endAt != null) ...{'startAt': _iso(startAt), 'endAt': _iso(endAt)},
          if (position != null) ...{'latitude': '${position.latitude}', 'longitude': '${position.longitude}'},
        },
      );

  @override
  Future<Result<List<SavedSearch>>> savedSearches() =>
      _get('/me/saved-searches', (data) => _list(data, SavedSearch.fromJson));

  @override
  Future<Result<SavedSearch>> saveSearch(String name, SearchCriteria criteria) => guardApi(() async {
        final response = await _dio.post<dynamic>(
          '/me/saved-searches',
          data: {'name': name.trim(), 'criteria': criteria.toJson()},
        );
        return SavedSearch.fromJson(_map(response.data));
      });

  @override
  Future<Result<void>> deleteSavedSearch(String id) => _send(() => _dio.delete<dynamic>('/me/saved-searches/$id'));

  @override
  Future<Result<List<SearchHistoryEntry>>> history() =>
      _get('/me/search-history', (data) => _list(data, SearchHistoryEntry.fromJson));

  @override
  Future<Result<void>> clearHistory() => _send(() => _dio.delete<dynamic>('/me/search-history'));

  @override
  Future<Result<List<FavoriteEntry>>> favorites() =>
      _get('/me/favorites', (data) => _list(data, FavoriteEntry.fromJson));

  @override
  Future<Result<Set<String>>> favoriteIds() => _get(
        '/me/favorites/ids',
        (data) => ((data as List?) ?? const []).map((id) => id.toString()).toSet(),
      );

  @override
  Future<Result<void>> addFavorite(String vehicleId) => _send(() => _dio.put<dynamic>('/me/favorites/$vehicleId'));

  @override
  Future<Result<void>> removeFavorite(String vehicleId) =>
      _send(() => _dio.delete<dynamic>('/me/favorites/$vehicleId'));

  @override
  Future<Result<List<Recommendation>>> recommendations() =>
      _get('/me/recommendations', (data) => _list(_map(data)['items'], Recommendation.fromJson));

  @override
  Future<Result<void>> dismissRecommendation(String vehicleId) =>
      _send(() => _dio.post<dynamic>('/me/recommendations/$vehicleId/dismiss'));

  @override
  Future<Result<InterpretedSearch>> interpret(String text) =>
      _get('/search/interpret', (data) => InterpretedSearch.fromJson(_map(data)), query: {'q': text});
}
