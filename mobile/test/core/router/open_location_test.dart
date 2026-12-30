import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:wayicar/core/router/open_location.dart';

/// Same shape as the app router: tabs in a StatefulShellRoute, full-screen
/// pages (notification center, contract…) outside it.
GoRouter _router() => GoRouter(
      initialLocation: '/home',
      routes: [
        StatefulShellRoute.indexedStack(
          builder: (_, _, shell) => Scaffold(body: shell),
          branches: [
            StatefulShellBranch(routes: [
              GoRoute(path: '/home', builder: (_, _) => const Text('Accueil')),
            ]),
            StatefulShellBranch(routes: [
              GoRoute(
                path: '/bookings',
                builder: (_, _) => const Text('Réservations'),
                routes: [GoRoute(path: ':id', builder: (_, state) => Text('Réservation ${state.pathParameters['id']}'))],
              ),
            ]),
          ],
        ),
        GoRoute(
          path: '/inbox',
          builder: (context, _) => Scaffold(
            body: Column(children: [
              TextButton(onPressed: () => context.openLocation('/bookings/b1'), child: const Text('Ouvrir la réservation')),
              TextButton(onPressed: () => context.openLocation('/contract'), child: const Text('Ouvrir le contrat')),
            ]),
          ),
        ),
        GoRoute(path: '/contract', builder: (_, _) => const Scaffold(body: Text('Contrat'))),
      ],
    );

void main() {
  Future<GoRouter> pumpInbox(WidgetTester tester) async {
    final router = _router();
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    router.push('/inbox');
    await tester.pumpAndSettle();
    return router;
  }

  testWidgets('opens a page of the tab shell from a page outside it', (tester) async {
    await pumpInbox(tester);

    await tester.tap(find.text('Ouvrir la réservation'));
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    expect(find.text('Réservation b1'), findsOneWidget);
  });

  testWidgets('pushes a page outside the shell, so back returns to the caller', (tester) async {
    final router = await pumpInbox(tester);

    await tester.tap(find.text('Ouvrir le contrat'));
    await tester.pumpAndSettle();
    expect(find.text('Contrat'), findsOneWidget);

    router.pop();
    await tester.pumpAndSettle();
    expect(find.text('Ouvrir le contrat'), findsOneWidget);
  });
}
