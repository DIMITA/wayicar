import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/profile/application/current_user_provider.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/profile/presentation/profile_step_identity_screen.dart';

class _MockRepo extends Mock implements UsersRepository {}

UserMe _emptyUser() => const UserMe(
  id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr', profileComplete: false,
);

void main() {
  late _MockRepo repo;

  setUp(() {
    repo = _MockRepo();
    when(() => repo.getMe()).thenAnswer((_) async => _emptyUser());
  });

  testWidgets('Continue button is disabled when fields are empty', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepIdentityScreen()),
    ));
    await tester.pumpAndSettle();
    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);
  });

  testWidgets('Continue button becomes enabled when both names are filled', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepIdentityScreen()),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('first-name-field')), 'Wilfried');
    await tester.enterText(find.byKey(const Key('last-name-field')), 'Houedanou');
    await tester.pump();

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNotNull);
  });

  testWidgets('Tapping Continue calls updateProfile with the right delta', (tester) async {
    when(() => repo.updateProfile(any())).thenAnswer((_) async => _emptyUser());

    await tester.pumpWidget(ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: ProfileStepIdentityScreen()),
    ));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('first-name-field')), 'Wilfried');
    await tester.enterText(find.byKey(const Key('last-name-field')), 'Houedanou');
    await tester.pump(); // rebuild so canContinue → true before tapping
    await tester.tap(find.byType(ElevatedButton));
    await tester.pump();

    verify(() => repo.updateProfile({'firstName': 'Wilfried', 'lastName': 'Houedanou'})).called(1);
  });
}
