import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/vehicles/domain/field_errors.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_form.dart';
import 'package:wayicar/features/vehicles/presentation/my_vehicles_controller.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_catalog_controller.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_controller.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_history_provider.dart';

import '../../../helpers/test_container.dart';
import '../vehicle_fakes.dart';
import '../vehicle_fixtures.dart';

void main() {
  setUpAll(registerVehicleFallbacks);

  late MockVehicleRepository repository;
  late InMemoryVehicleLocalStore store;

  setUp(() {
    repository = MockVehicleRepository();
    store = InMemoryVehicleLocalStore();
  });

  ProviderContainer makeVehicleContainer() => makeContainer(
        signedIn: true,
        overrides: vehicleOverrides(repository: repository, store: store),
      );

  group('catalog', () {
    test('fetches then keeps an offline copy', () async {
      when(() => repository.fetchCatalog()).thenAnswer((_) async => Success(VehicleCatalog.fromJson(catalogJson())));
      final container = makeVehicleContainer();

      final catalog = await container.read(vehicleCatalogProvider.future);

      expect(catalog.categories, contains('SEDAN'));
      expect(store.catalog, isNotNull);
    });

    test('falls back to the default catalog offline, so the wizard still works', () async {
      when(() => repository.fetchCatalog()).thenAnswer((_) async => const Failure(offlineFailure));
      final container = makeVehicleContainer();

      final catalog = await container.read(vehicleCatalogProvider.future);

      expect(catalog.limits.minPhotos, 5);
      expect(catalog.equipment['COMFORT'], contains('AIR_CONDITIONING'));
      expect(catalog.countries, contains('BJ'));
    });
  });

  group('my vehicles', () {
    test('shows the offline copy first, then refreshes it', () async {
      store.lists[vehicleUserId] = [VehicleSummary.fromJson(summaryJson(brand: 'Ancien'))];
      when(() => repository.fetchMine()).thenAnswer((_) async => Success([VehicleSummary.fromJson(summaryJson())]));
      final container = makeVehicleContainer();

      expect((await container.read(myVehiclesProvider.future)).single.brand, 'Ancien');
      await Future<void>.delayed(Duration.zero);

      expect(container.read(myVehiclesProvider).value!.single.brand, 'Toyota');
      expect(store.lists[vehicleUserId]!.single.brand, 'Toyota');
    });

    test('keeps the list when the refresh fails offline', () async {
      store.lists[vehicleUserId] = [VehicleSummary.fromJson(summaryJson())];
      when(() => repository.fetchMine()).thenAnswer((_) async => const Failure(offlineFailure));
      final container = makeVehicleContainer();
      await container.read(myVehiclesProvider.future);

      final failure = await container.read(myVehiclesProvider.notifier).refresh();

      expect(failure, offlineFailure);
      expect(container.read(myVehiclesProvider).value, hasLength(1));
    });

    test('a first load without network is an error', () async {
      when(() => repository.fetchMine()).thenAnswer((_) async => const Failure(offlineFailure));
      final container = makeVehicleContainer();

      await expectLater(container.read(myVehiclesProvider.future), throwsA(offlineFailure));
    });
  });

  group('vehicle', () {
    late ProviderContainer container;

    setUp(() {
      when(() => repository.fetch('v1')).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
      when(() => repository.fetchMine()).thenAnswer((_) async => Success([VehicleSummary.fromJson(summaryJson())]));
      when(() => repository.fetchCatalog()).thenAnswer((_) async => Success(VehicleCatalog.fromJson(catalogJson())));
      container = makeVehicleContainer();
    });

    VehicleController controller() => container.read(vehicleProvider('v1').notifier);

    test('loads and caches the owner view', () async {
      final vehicle = await container.read(vehicleProvider('v1').future);

      expect(vehicle.title, 'Toyota Corolla · 2019');
      expect(store.vehicles['$vehicleUserId:v1'], isNotNull);
    });

    test('refuses to save an invalid section without calling the API', () async {
      await container.read(vehicleProvider('v1').future);

      final failure = await controller().saveSection(
        VehicleSection.pricing,
        const VehicleForm(values: {'dailyPrice': '10', 'depositAmount': '100000'}),
      );

      expect(failure, isA<FieldErrors>());
      expect((failure! as FieldErrors).fields.keys, ['dailyPrice']);
      verifyNever(() => repository.updatePricing(any(), any()));
    });

    test('saves each section on its route and updates the list', () async {
      when(() => repository.updatePricing('v1', any()))
          .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(dailyPrice: 40000))));
      when(() => repository.update('v1', any())).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
      when(() => repository.updateFeatures('v1', any())).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
      await container.read(myVehiclesProvider.future);
      await container.read(vehicleProvider('v1').future);

      expect(await controller().saveSection(VehicleSection.pricing, const VehicleForm(values: {'dailyPrice': '40000', 'depositAmount': '100000'})), isNull);
      expect(container.read(vehicleProvider('v1')).value!.pricing.dailyPrice, 40000);
      expect(container.read(myVehiclesProvider).value!.single.dailyPrice, 40000);
      verify(() => repository.updatePricing('v1', any(that: containsPair('dailyPrice', 40000)))).called(1);

      await controller().saveSection(VehicleSection.equipment, const VehicleForm(equipment: {'GPS'}));
      verify(() => repository.updateFeatures('v1', {'equipment': ['GPS'], 'options': <Object?>[]})).called(1);
    });

    test('submits, archives, restores', () async {
      when(() => repository.submit('v1'))
          .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(status: 'PENDING_REVIEW'))));
      when(() => repository.archive('v1')).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(status: 'ARCHIVED'))));
      when(() => repository.restore('v1')).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
      await container.read(vehicleProvider('v1').future);

      expect(await controller().submit(), isNull);
      expect(container.read(vehicleProvider('v1')).value!.status, VehicleStatus.pendingReview);
      await controller().archive();
      expect(container.read(vehicleProvider('v1')).value!.status, VehicleStatus.archived);
      await controller().restore();
      expect(container.read(vehicleProvider('v1')).value!.status, VehicleStatus.draft);
    });

    test('an incomplete submission reloads the checklist', () async {
      when(() => repository.submit('v1')).thenAnswer((_) async => Failure(apiFailure('VEHICLE_INCOMPLETE', 'Incomplète.')));
      await container.read(vehicleProvider('v1').future);

      final failure = await controller().submit();

      expect(failure!.code, 'VEHICLE_INCOMPLETE');
      verify(() => repository.fetch('v1')).called(2);
    });

    test('deleting removes it from my vehicles', () async {
      when(() => repository.delete('v1')).thenAnswer((_) async => const Success(null));
      await container.read(myVehiclesProvider.future);
      await container.read(vehicleProvider('v1').future);

      expect(await controller().delete(), isNull);
      expect(container.read(myVehiclesProvider).value, isEmpty);
    });

    test('the history tells the owner’s actions apart', () async {
      when(() => repository.fetchHistory('v1', ownerId: vehicleUserId)).thenAnswer((_) async => const Success([]));

      expect(await container.read(vehicleHistoryProvider('v1').future), isEmpty);
    });
  });
}
