import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/profile/presentation/profile_step_location_role_screen.dart';
import 'package:carpool_mobile/features/profile/presentation/widgets/geolocation_port.dart';

class _MockRepo extends Mock implements UsersRepository {}

class _DeniedGeolocation implements GeolocationPort {
  @override
  Future<LocationPermission> requestPermission() async => LocationPermission.denied;
  @override
  Future<Position> getCurrentPosition() => throw UnimplementedError('not used when permission denied');
}

UserMe _userReadyForStep3() => const UserMe(
  id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr',
  firstName: 'A', lastName: 'B', photoUrl: 'https://x/y', profileComplete: false,
);

ProfileStepLocationRoleScreen _screen() =>
    ProfileStepLocationRoleScreen(geolocation: _DeniedGeolocation());

void main() {
  late _MockRepo repo;

  setUp(() {
    repo = _MockRepo();
    when(() => repo.getMe()).thenAnswer((_) async => _userReadyForStep3());
  });

  testWidgets('Finish disabled until both city and role selected', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [usersRepositoryProvider.overrideWithValue(repo)],
        child: MaterialApp(home: _screen()),
      ),
    );
    await tester.pumpAndSettle();

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);
  });

  testWidgets('Selecting role and entering city enables Finish', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [usersRepositoryProvider.overrideWithValue(repo)],
        child: MaterialApp(home: _screen()),
      ),
    );
    await tester.pumpAndSettle();

    // Without a Google Places key in test env, CityPicker falls back to a
    // plain TextField keyed 'city-text-field'.
    await tester.enterText(find.byKey(const Key('city-text-field')), 'Dakar');
    await tester.tap(find.byKey(const Key('role-card-guest')));
    await tester.pump();

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNotNull);
  });

  testWidgets('Tapping Finish patches with city + role', (tester) async {
    when(() => repo.updateProfile(any())).thenAnswer((_) async => _userReadyForStep3());

    await tester.pumpWidget(
      ProviderScope(
        overrides: [usersRepositoryProvider.overrideWithValue(repo)],
        child: MaterialApp(home: _screen()),
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('city-text-field')), 'Dakar');
    await tester.tap(find.byKey(const Key('role-card-host')));
    await tester.pump();

    // Scroll the button into view since it may be below the 600px test canvas.
    await tester.ensureVisible(find.byType(ElevatedButton));
    await tester.tap(find.byType(ElevatedButton));
    await tester.pump();

    verify(() => repo.updateProfile({'city': 'Dakar', 'role': 'host'})).called(1);
  });
}
