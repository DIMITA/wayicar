import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../helpers/fixtures.dart';
import '../../helpers/mocks.dart';
import '../../helpers/pump_app.dart';
import 'vehicle_fakes.dart';
import 'vehicle_fixtures.dart';

/// Everything a vehicle screen needs, with sensible defaults: a verified
/// owner, the catalog, vehicle `v1` as a draft.
class VehicleHarness {
  VehicleHarness() {
    when(() => profile.cachedUser()).thenReturn(owner);
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(owner));
    when(() => repository.fetchCatalog()).thenAnswer((_) async => Success(VehicleCatalog.fromJson(catalogJson())));
    when(() => repository.fetch(any())).thenAnswer((_) async => Success(vehicle));
    when(() => repository.fetchMine()).thenAnswer((_) async => Success([vehicle.toSummary()]));
    when(() => repository.fetchPhotos(any())).thenAnswer((_) async => Success(vehicle.photos));
    when(() => repository.fetchDocuments(any())).thenAnswer((_) async => const Success([]));
    store.catalog = VehicleCatalog.fromJson(catalogJson());
  }

  final repository = MockVehicleRepository();
  final store = InMemoryVehicleLocalStore();
  final capture = FakeKycPhotoCapture();
  final processor = FakeKycImageProcessor();
  final location = FakeLocationService();
  final profile = MockProfileRepository();

  AppUser owner = sampleUser(roles: const ['DRIVER', 'OWNER'], kycStatus: 'VERIFIED');
  Vehicle vehicle = Vehicle.fromJson(vehicleJson());

  /// Shows [value] for every GET of the vehicle, cached first.
  void showVehicle(Vehicle value) {
    vehicle = value;
    store.vehicles['$vehicleUserId:${value.id}'] = value;
    when(() => repository.fetch(value.id)).thenAnswer((_) async => Success(value));
    when(() => repository.fetchPhotos(value.id)).thenAnswer((_) async => Success(value.photos));
  }

  void useOwner(AppUser user) {
    owner = user;
    when(() => profile.cachedUser()).thenReturn(user);
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(user));
  }

  Future<GoRouter> pump(WidgetTester tester, Widget screen, {List<String> stubs = const [], bool online = true}) =>
      pumpScreen(
        tester,
        screen,
        signedIn: true,
        online: online,
        stubs: stubs,
        overrides: [
          ...vehicleOverrides(
            repository: repository,
            store: store,
            capture: capture,
            processor: processor,
            location: location,
          ),
          profileRepositoryProvider.overrideWithValue(profile),
        ],
      );
}

/// Scrolls the first scrollable until [finder] is built, then taps it.
Future<void> tapVisible(WidgetTester tester, Finder finder) async {
  if (finder.evaluate().isEmpty) {
    await tester.scrollUntilVisible(finder, 200, scrollable: find.byType(Scrollable).first);
  }
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

/// The text field of the [index]-th AppTextField labelled [label].
Finder fieldLabelled(String label, {int index = 0}) => find.descendant(
      of: find.ancestor(of: find.text(label).at(index), matching: find.byType(Column)).first,
      matching: find.byType(TextField),
    );
