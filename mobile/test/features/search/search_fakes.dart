import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/clock.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/data/search_providers.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_repository.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/vehicles/data/vehicle_location_service.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';

import '../../helpers/fixtures.dart';
import '../../helpers/mocks.dart';
import 'search_fixtures.dart';

class MockSearchRepository extends Mock implements SearchRepository {}

const offline = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

AppFailure apiError(String code, String message, {int status = 422}) =>
    AppFailure(code: code, message: message, statusCode: status);

/// 20 October 2026, 10:00 UTC.
final searchNow = DateTime.utc(2026, 10, 20, 10);

class FakePositionService implements VehicleLocationService {
  (double, double)? position = (6.3654, 2.4183);
  String? error;
  int calls = 0;

  @override
  Future<(double, double)> currentPosition() async {
    calls++;
    if (error != null) throw LocationUnavailable(error!);
    return position!;
  }
}

void registerSearchFallbacks() {
  registerFallbackValue(const SearchCriteria());
  registerFallbackValue(Period(DateTime.utc(2026), DateTime.utc(2026, 2)));
  registerFallbackValue(DateTime.utc(2026));
}

/// A repository that answers like an empty but healthy API.
MockSearchRepository emptySearchRepository() {
  final repository = MockSearchRepository();
  when(() => repository.search(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
      .thenAnswer((_) async => Success(SearchPage.fromJson(pageJson(results: []))));
  when(() => repository.preview(any(), size: any(named: 'size')))
      .thenAnswer((_) async => Success(SearchPage.fromJson(pageJson(results: []))));
  when(() => repository.facets(any())).thenAnswer((_) async => const Success(SearchFacets.empty));
  when(() => repository.mapPoints(any())).thenAnswer((_) async => const Success(MapPoints.empty));
  when(() => repository.history()).thenAnswer((_) async => const Success([]));
  when(() => repository.savedSearches()).thenAnswer((_) async => const Success([]));
  when(() => repository.favoriteIds()).thenAnswer((_) async => const Success(<String>{}));
  when(() => repository.favorites()).thenAnswer((_) async => const Success([]));
  when(() => repository.addFavorite(any())).thenAnswer((_) async => const Success(null));
  when(() => repository.removeFavorite(any())).thenAnswer((_) async => const Success(null));
  return repository;
}

/// Overrides of a search screen or controller test: repository, offline
/// store, position, clock, and a signed-in user `u1` when [signedIn].
List<Override> searchOverrides({
  required SearchRepository repository,
  required SearchLocalStore store,
  FakePositionService? position,
  MockProfileRepository? profile,
  Stream<bool>? connectivity,
}) {
  final user = sampleUser();
  final profileRepository = profile ?? MockProfileRepository();
  if (profile == null) {
    when(() => profileRepository.cachedUser()).thenReturn(user);
    when(() => profileRepository.fetchMe()).thenAnswer((_) async => Success(user));
  }
  return [
    searchRepositoryProvider.overrideWithValue(repository),
    searchLocalStoreProvider.overrideWithValue(store),
    searchPositionServiceProvider.overrideWithValue(position ?? FakePositionService()),
    clockProvider.overrideWithValue(() => searchNow),
    profileRepositoryProvider.overrideWithValue(profileRepository),
    if (connectivity != null) connectivityProvider.overrideWith((ref) => connectivity),
  ];
}
