import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/presentation/registration_controller.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_email_screen.dart';

import '../../../../helpers/pump_app.dart';

void main() {
  Finder continueButton() => find.widgetWithText(FilledButton, 'Continuer');

  testWidgets('validates the address before continuing', (tester) async {
    await pumpScreen(tester, const RegistrationEmailScreen(), stubs: [AppRoutes.registerPassword]);

    expect(tester.widget<FilledButton>(continueButton()).onPressed, isNull);
    await tester.enterText(find.byType(TextField), 'awa@');
    await tester.pump();
    await tester.tap(continueButton());
    await tester.pump();

    expect(find.text('Cette adresse e-mail n’est pas valide.'), findsOneWidget);
    expect(find.text(stubFor(AppRoutes.registerPassword)), findsNothing);
  });

  testWidgets('saves the normalized email and opens the password step', (tester) async {
    await pumpScreen(tester, const RegistrationEmailScreen(), stubs: [AppRoutes.registerPassword]);

    await tester.enterText(find.byType(TextField), ' Awa@Example.com ');
    await tester.pump();
    await tester.tap(continueButton());
    await tester.pumpAndSettle();

    final container = ProviderScope.containerOf(tester.element(find.byType(Scaffold).first));
    expect(container.read(registrationControllerProvider).email, 'awa@example.com');
    expect(find.text(stubFor(AppRoutes.registerPassword)), findsOneWidget);
  });
}
