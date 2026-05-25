import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/home/presentation/home_shell.dart';

class _MockRepo extends Mock implements UsersRepository {}

UserMe _userWithRole(String role, {String? photoUrl}) => UserMe(
  id: 'u1', phone: '+221700000000', kycStatus: 'approved', locale: 'fr',
  firstName: 'A', lastName: 'B', photoUrl: photoUrl,
  city: 'Dakar', role: role, profileComplete: true,
);

Future<void> _pump(WidgetTester tester, UserMe user) async {
  final repo = _MockRepo();
  when(() => repo.getMe()).thenAnswer((_) async => user);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [usersRepositoryProvider.overrideWithValue(repo)],
      child: const MaterialApp(home: HomeShell()),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('guest sees 3 tabs (Rechercher, Réservations, Profil)', (tester) async {
    await _pump(tester, _userWithRole('guest'));
    expect(find.text('Rechercher'), findsNWidgets(2)); // bottom-nav label + AppBar
    expect(find.text('Mes annonces'), findsNothing);
    expect(find.text('Réservations'), findsOneWidget);
    expect(find.text('Profil'), findsOneWidget);
  });

  testWidgets('host sees 3 tabs (Mes annonces, Réservations, Profil)', (tester) async {
    await _pump(tester, _userWithRole('host'));
    expect(find.text('Rechercher'), findsNothing);
    expect(find.text('Mes annonces'), findsNWidgets(2));
    expect(find.text('Réservations'), findsOneWidget);
    expect(find.text('Profil'), findsOneWidget);
  });

  testWidgets('both sees all 4 tabs', (tester) async {
    await _pump(tester, _userWithRole('both'));
    expect(find.text('Rechercher'), findsNWidgets(2));
    expect(find.text('Mes annonces'), findsOneWidget);
    expect(find.text('Réservations'), findsOneWidget);
    expect(find.text('Profil'), findsOneWidget);
  });

  testWidgets('tapping a tab switches the body', (tester) async {
    // No photoUrl so the ProfileScreen falls back to an icon instead of
    // triggering a NetworkImage fetch that fails in flutter_test.
    await _pump(tester, _userWithRole('both'));
    // First tab is Rechercher → AppBar title visible.
    expect(find.text('Recherche de véhicules — bientôt disponible.'), findsOneWidget);
    // Tap "Profil" (bottom-nav label).
    await tester.tap(find.text('Profil'));
    await tester.pumpAndSettle();
    expect(find.text('Recherche de véhicules — bientôt disponible.'), findsNothing);
    expect(find.text('Se déconnecter'), findsOneWidget);
  });
}
