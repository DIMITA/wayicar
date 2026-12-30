import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/app.dart';
import 'package:wayicar/features/payments/data/payments_local_store.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/home/presentation/home_tab.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/vehicles/data/vehicle_local_store.dart';
import 'package:wayicar/features/vehicles/data/vehicle_providers.dart';
import 'package:wayicar/features/vehicles/presentation/screens/my_vehicles_screen.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../payments/payment_fakes.dart';
import '../../helpers/fixtures.dart';
import '../../helpers/mocks.dart';
import '../../helpers/pump_app.dart';
import '../vehicles/vehicle_fakes.dart';

void main() {
  setUpAll(registerVehicleFallbacks);

  late MockProfileRepository profile;
  late MockVehicleRepository vehicles;

  setUp(() {
    profile = MockProfileRepository();
    vehicles = MockVehicleRepository();
    when(() => vehicles.fetchMine()).thenAnswer((_) async => const Success([]));
    when(() => vehicles.fetchCatalog()).thenAnswer((_) async => const Failure(offlineFailure));
  });

  Future<void> pumpApp(WidgetTester tester, AppUser user) async {
    when(() => profile.cachedUser()).thenReturn(user);
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(user));
    usePhoneSurface(tester);
    await tester.pumpWidget(ProviderScope(
      retry: (_, _) => null,
      overrides: [
        ...baseOverrides(signedIn: true),
        authRepositoryProvider.overrideWithValue(MockAuthRepository()),
        profileRepositoryProvider.overrideWithValue(profile),
        paymentsLocalStoreProvider.overrideWithValue(InMemoryOfflineCopyStore()),
        vehicleRepositoryProvider.overrideWithValue(vehicles),
        vehicleLocalStoreProvider.overrideWithValue(InMemoryVehicleLocalStore()),
      ],
      child: const WayicarApp(),
    ));
    await tester.pumpAndSettle();
  }

  test('only owners see the vehicles tab', () {
    expect(HomeTab.visibleTo(isOwner: false), isNot(contains(HomeTab.vehicles)));
    expect(HomeTab.visibleTo(isOwner: true), [
      HomeTab.explore,
      HomeTab.bookings,
      HomeTab.vehicles,
      HomeTab.messages,
      HomeTab.profile,
    ]);
    expect(HomeTab.ofBranch(4), HomeTab.vehicles);
  });

  testWidgets('a driver has the four Figma tabs', (tester) async {
    await pumpApp(tester, sampleUser());

    expect(find.text('Véhicules'), findsNothing);
    expect(find.text('Profil'), findsOneWidget);
  });

  testWidgets('an owner opens « Mes véhicules » from the tab bar', (tester) async {
    await pumpApp(tester, sampleUser(roles: const ['DRIVER', 'OWNER'], kycStatus: 'VERIFIED'));

    await tester.tap(find.text('Véhicules'));
    await tester.pumpAndSettle();

    expect(find.byType(MyVehiclesScreen), findsOneWidget);
  });

  testWidgets('an owner opens « Mes véhicules » from the profile', (tester) async {
    await pumpApp(tester, sampleUser(roles: const ['DRIVER', 'OWNER'], kycStatus: 'VERIFIED'));

    await tester.tap(find.text('Profil'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Mes véhicules'), 200, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Mes véhicules'));
    await tester.pumpAndSettle();

    expect(find.byType(MyVehiclesScreen), findsOneWidget);
  });
}
