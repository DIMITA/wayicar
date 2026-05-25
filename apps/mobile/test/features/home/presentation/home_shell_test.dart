import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/home/presentation/home_shell.dart';
import 'package:carpool_mobile/features/search/application/search_provider.dart';
import 'package:carpool_mobile/features/search/domain/search_result.dart';

class _MockUsersRepo extends Mock implements UsersRepository {}

UserMe _userWithRole(String role, {String? photoUrl}) => UserMe(
      id: 'u1',
      phone: '+221700000000',
      kycStatus: 'approved',
      locale: 'fr',
      firstName: 'A',
      lastName: 'B',
      photoUrl: photoUrl,
      city: 'Dakar',
      role: role,
      profileComplete: true,
    );

Future<void> _pump(WidgetTester tester, UserMe user) async {
  final repo = _MockUsersRepo();
  when(() => repo.getMe()).thenAnswer((_) async => user);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        usersRepositoryProvider.overrideWithValue(repo),
        searchResultsProvider.overrideWith(
          (_) async => const SearchResponse(
            items: [],
            page: 1,
            pageSize: 20,
            total: 0,
          ),
        ),
      ],
      child: const MaterialApp(home: HomeShell()),
    ),
  );
  // Pump once to let FutureProvider settle without full pumpAndSettle
  // (avoids the pre-existing timeout on the search network mock).
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 100));
}

void main() {
  testWidgets('guest sees 3 tabs (Rechercher, Réservations, Profil)',
      (tester) async {
    await _pump(tester, _userWithRole('guest'));
    // 'Rechercher' appears in: CpHeader title + bottom nav label.
    expect(find.text('Rechercher'), findsNWidgets(2));
    expect(find.text('Mes annonces'), findsNothing);
    expect(find.text('Réservations'), findsOneWidget);
    expect(find.text('Profil'), findsOneWidget);
  });

  testWidgets('host sees 3 tabs (Mes annonces, Réservations, Profil)',
      (tester) async {
    final repo = _MockUsersRepo();
    when(() => repo.getMe())
        .thenAnswer((_) async => _userWithRole('host'));
    await tester.pumpWidget(
      ProviderScope(
        overrides: [usersRepositoryProvider.overrideWithValue(repo)],
        child: const MaterialApp(home: HomeShell()),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));

    expect(find.text('Rechercher'), findsNothing);
    // 'Mes annonces' in bottom nav label (header only renders after data loads).
    expect(find.text('Mes annonces'), findsAtLeastNWidgets(1));
    expect(find.text('Réservations'), findsOneWidget);
    expect(find.text('Profil'), findsOneWidget);
  });

  testWidgets('both sees all 4 tabs', (tester) async {
    await _pump(tester, _userWithRole('both'));
    // 'Rechercher' in CpHeader + bottom nav label.
    expect(find.text('Rechercher'), findsNWidgets(2));
    expect(find.text('Mes annonces'), findsOneWidget);
    expect(find.text('Réservations'), findsOneWidget);
    expect(find.text('Profil'), findsOneWidget);
  });

  testWidgets('tapping a tab switches the body', (tester) async {
    // No photoUrl so the ProfileScreen falls back to an icon instead of
    // triggering a NetworkImage fetch that fails in flutter_test.
    await _pump(tester, _userWithRole('both'));
    // First tab is Rechercher → CpHeader title visible, placeholder gone.
    expect(find.text('Rechercher'), findsNWidgets(2));
    // Tap "Profil" (bottom-nav label).
    await tester.tap(find.text('Profil'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Se déconnecter'), findsOneWidget);
  });
}
