import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/profile/presentation/profile_step_location_role_screen.dart';

class _MockRepo extends Mock implements UsersRepository {}

UserMe _userReadyForStep3() => const UserMe(
  id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr',
  firstName: 'A', lastName: 'B', photoUrl: 'https://x/y', profileComplete: false,
);

/// Builds the widget and drains the GPS permission timer (5-second timeout in
/// CityPicker._tryGps) so no pending timers remain after the test ends.
Future<void> _pumpScreen(WidgetTester tester, Widget child) async {
  await tester.pumpWidget(child);
  // Advance past the 5-second Geolocator.requestPermission timeout so the
  // GPS timer is flushed and CityPicker settles into its fallback TextField.
  await tester.pump(const Duration(seconds: 6));
}

void main() {
  late _MockRepo repo;

  setUp(() {
    repo = _MockRepo();
    when(() => repo.getMe()).thenAnswer((_) async => _userReadyForStep3());
  });

  testWidgets('Finish disabled until both city and role selected', (tester) async {
    await _pumpScreen(
      tester,
      ProviderScope(
        overrides: [usersRepositoryProvider.overrideWithValue(repo)],
        child: const MaterialApp(home: ProfileStepLocationRoleScreen()),
      ),
    );

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);
  });

  testWidgets('Selecting role and entering city enables Finish', (tester) async {
    await _pumpScreen(
      tester,
      ProviderScope(
        overrides: [usersRepositoryProvider.overrideWithValue(repo)],
        child: const MaterialApp(home: ProfileStepLocationRoleScreen()),
      ),
    );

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

    await _pumpScreen(
      tester,
      ProviderScope(
        overrides: [usersRepositoryProvider.overrideWithValue(repo)],
        child: const MaterialApp(home: ProfileStepLocationRoleScreen()),
      ),
    );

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
