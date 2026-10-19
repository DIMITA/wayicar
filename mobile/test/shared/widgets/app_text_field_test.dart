import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/app_text_field.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('shows the label above the field and the error below', (tester) async {
    await pumpWidgetInApp(
      tester,
      const AppTextField(label: 'Adresse e-mail', errorText: 'Cette adresse e-mail n’est pas valide.'),
    );

    expect(find.text('Adresse e-mail'), findsOneWidget);
    expect(find.text('Cette adresse e-mail n’est pas valide.'), findsOneWidget);
  });

  testWidgets('password field hides the text and can reveal it', (tester) async {
    await pumpWidgetInApp(tester, const AppTextField(label: 'Mot de passe', isPassword: true));

    TextField field() => tester.widget<TextField>(find.byType(TextField));
    expect(field().obscureText, isTrue);

    await tester.tap(find.byTooltip('Afficher le mot de passe'));
    await tester.pump();

    expect(field().obscureText, isFalse);
    expect(find.byTooltip('Masquer le mot de passe'), findsOneWidget);
  });

  testWidgets('reports changes', (tester) async {
    String? value;
    await pumpWidgetInApp(tester, AppTextField(label: 'Prénom', onChanged: (v) => value = v));

    await tester.enterText(find.byType(TextField), 'Awa');

    expect(value, 'Awa');
  });
}
