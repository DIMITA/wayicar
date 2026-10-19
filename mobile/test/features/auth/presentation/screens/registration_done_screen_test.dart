import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_done_screen.dart';

import '../../../../helpers/pump_app.dart';

void main() {
  testWidgets('confirms the account and opens the app', (tester) async {
    await pumpScreen(tester, const RegistrationDoneScreen(), stubs: [AppRoutes.home], signedIn: true);

    expect(find.text('Votre compte est créé'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Découvrir les véhicules'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.home)), findsOneWidget);
  });
}
