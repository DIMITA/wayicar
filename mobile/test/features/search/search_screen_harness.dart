import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/search/presentation/catalog_vehicle_controller.dart';
import 'package:wayicar/features/search/presentation/widgets/period_picker.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/domain/user_settings.dart';
import 'package:wayicar/features/vehicles/data/vehicle_local_store.dart';
import 'package:wayicar/features/vehicles/data/vehicle_providers.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';

import '../../helpers/fixtures.dart';
import '../../helpers/mocks.dart';
import '../../helpers/pump_app.dart';
import '../vehicles/vehicle_fakes.dart';
import 'search_fakes.dart';
import 'search_fixtures.dart';

/// Everything a search screen needs: a healthy empty API, the offline store,
/// a position, settings, the vehicle catalog and a scripted period picker.
class SearchHarness {
  SearchHarness() {
    when(() => settings.fetch()).thenAnswer((_) async => Success(UserSettings.fromJson(settingsJson())));
    when(() => settings.update(any())).thenAnswer(
      (invocation) async => Success(invocation.positionalArguments.first as UserSettings),
    );
    when(() => vehicles.fetchCatalog()).thenAnswer((_) async => const Failure(offline));
    vehicleStore.catalog = VehicleCatalog.fallback;
  }

  final repository = emptySearchRepository();
  final store = MemorySearchLocalStore();
  final position = FakePositionService();
  final settings = MockSettingsRepository();
  final vehicles = MockVehicleRepository();
  final vehicleStore = InMemoryVehicleLocalStore();

  /// What the period picker « chooses ».
  RentalPeriod? pickedPeriod;

  void answerSearch(Map<String, dynamic> page, {int pageNumber = 1}) =>
      when(() => repository.search(any(), page: pageNumber, pageSize: any(named: 'pageSize')))
          .thenAnswer((_) async => Success(SearchPage.fromJson(page)));

  /// The vehicles of « Près de vous ».
  void answerPreview(List<Map<String, dynamic>> results) =>
      when(() => repository.preview(any(), size: any(named: 'size')))
          .thenAnswer((_) async => Success(SearchPage.fromJson(pageJson(results: results))));

  SearchCriteria lastPreview() =>
      verify(() => repository.preview(captureAny(), size: any(named: 'size'))).captured.last as SearchCriteria;

  /// The criteria of the last GET /search/vehicles.
  SearchCriteria lastSearch() =>
      verify(() => repository.search(captureAny(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
          .captured
          .last as SearchCriteria;

  List<Override> get overrides => [
        ...searchOverrides(repository: repository, store: store, position: position),
        settingsRepositoryProvider.overrideWithValue(settings),
        vehicleRepositoryProvider.overrideWithValue(vehicles),
        vehicleLocalStoreProvider.overrideWithValue(vehicleStore),
        periodPickerProvider.overrideWithValue((context, {initial}) async => pickedPeriod),
      ];

  Future<GoRouter> pump(
    WidgetTester tester,
    Widget screen, {
    bool signedIn = true,
    List<String> stubs = const [],
    List<Override> extra = const [],
  }) =>
      pumpScreen(tester, screen, signedIn: signedIn, stubs: stubs, overrides: [...overrides, ...extra]);
}

/// A few results, cheapest first.
Map<String, dynamic> threeResults({int total = 3, int pageSize = 20}) => pageJson(total: total, pageSize: pageSize, results: [
      resultJson(id: 'v1', brand: 'Toyota', model: 'Corolla'),
      resultJson(id: 'v2', brand: 'Kia', model: 'Rio', dailyPrice: 20000, latitude: 6.37, longitude: 2.42),
      resultJson(id: 'v3', brand: 'Hyundai', model: 'Tucson', dailyPrice: 45000, latitude: 6.36, longitude: 2.40),
    ]);
