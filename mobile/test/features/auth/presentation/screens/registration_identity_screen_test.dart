import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/presentation/registration_controller.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_identity_screen.dart';

import '../../../../helpers/pump_app.dart';

void main() {
  testWidgets('requires first and last name', (tester) async {
    await pumpScreen(tester, const RegistrationIdentityScreen(), stubs: [AppRoutes.registerTerms]);
    final button = find.widgetWithText(FilledButton, 'Continuer');

    await tester.enterText(find.byType(TextField).at(0), 'Awa');
    await tester.pump();
    expect(tester.widget<FilledButton>(button).onPressed, isNull);

    await tester.enterText(find.byType(TextField).at(1), ' Diallo ');
    await tester.pump();
    await tester.tap(button);
    await tester.pumpAndSettle();

    final container = ProviderScope.containerOf(tester.element(find.byType(Scaffold).first));
    expect(container.read(registrationControllerProvider).lastName, 'Diallo');
    expect(find.text(stubFor(AppRoutes.registerTerms)), findsOneWidget);
  });
}
