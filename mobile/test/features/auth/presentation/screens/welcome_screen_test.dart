import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/presentation/screens/welcome_screen.dart';

import '../../../../helpers/pump_app.dart';

void main() {
  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const WelcomeScreen(),
        stubs: [AppRoutes.registerPhone, AppRoutes.login, AppRoutes.explore],
      );

  testWidgets('shows the Figma pitch', (tester) async {
    await pump(tester);

    expect(find.text('Louez la bonne voiture, près de chez vous'), findsOneWidget);
    expect(find.text('Bonjour ! La RAV4 est libre samedi ?'), findsOneWidget);
  });

  testWidgets('starts the sign-up', (tester) async {
    await pump(tester);

    await tester.tap(find.widgetWithText(FilledButton, 'Créer un compte'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.registerPhone)), findsOneWidget);
  });

  testWidgets('opens the login', (tester) async {
    await pump(tester);

    await tester.tap(find.widgetWithText(TextButton, 'Se connecter'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.login)), findsOneWidget);
  });

  testWidgets('a visitor can browse the vehicles without an account', (tester) async {
    await pump(tester);

    await tester.tap(find.widgetWithText(TextButton, 'Découvrir les véhicules'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.explore)), findsOneWidget);
  });
}
