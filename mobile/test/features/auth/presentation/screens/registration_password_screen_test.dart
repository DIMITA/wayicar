import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_password_screen.dart';

import '../../../../helpers/pump_app.dart';

void main() {
  Finder continueButton() => find.widgetWithText(FilledButton, 'Continuer');

  testWidgets('enables continue only when every rule is met', (tester) async {
    await pumpScreen(tester, const RegistrationPasswordScreen(), stubs: [AppRoutes.registerIdentity]);

    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'court');
    await tester.pump();
    expect(find.byKey(const ValueKey('minLength-unmet')), findsOneWidget);
    expect(tester.widget<FilledButton>(continueButton()).onPressed, isNull);

    await tester.enterText(fields.at(0), 'Baobab-2026!');
    await tester.enterText(fields.at(1), 'Baobab-2026!');
    await tester.pump();

    expect(find.byKey(const ValueKey('minLength-met')), findsOneWidget);
    expect(find.byKey(const ValueKey('confirmationMatches-met')), findsOneWidget);
    await tester.tap(continueButton());
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.registerIdentity)), findsOneWidget);
  });
}
