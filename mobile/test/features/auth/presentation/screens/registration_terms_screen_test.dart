import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_terms_screen.dart';

import '../../../../helpers/pump_app.dart';

void main() {
  testWidgets('the checkbox is mandatory', (tester) async {
    await pumpScreen(tester, const RegistrationTermsScreen(), stubs: [AppRoutes.registerRole]);
    final button = find.widgetWithText(FilledButton, 'Accepter et continuer');

    expect(tester.widget<FilledButton>(button).onPressed, isNull);
    expect(find.text('Cochez la case pour continuer.'), findsOneWidget);

    await tester.tap(find.byType(Checkbox));
    await tester.pump();
    expect(find.text('Cochez la case pour continuer.'), findsNothing);

    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.registerRole)), findsOneWidget);
  });
}
