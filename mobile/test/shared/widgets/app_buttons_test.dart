import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('primary button calls onPressed', (tester) async {
    var taps = 0;
    await pumpWidgetInApp(tester, PrimaryButton(label: 'Continuer', onPressed: () => taps++));

    await tester.tap(find.text('Continuer'));

    expect(taps, 1);
  });

  testWidgets('primary button is disabled without onPressed', (tester) async {
    await pumpWidgetInApp(tester, const PrimaryButton(label: 'Continuer', onPressed: null));

    final button = tester.widget<FilledButton>(find.byType(FilledButton));
    expect(button.onPressed, isNull);
  });

  testWidgets('primary button shows a spinner and ignores taps while loading', (tester) async {
    var taps = 0;
    await pumpWidgetInApp(
      tester,
      PrimaryButton(label: 'Continuer', isLoading: true, onPressed: () => taps++),
    );

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    await tester.tap(find.byType(FilledButton));
    expect(taps, 0);
  });

  testWidgets('secondary and ghost buttons render their label', (tester) async {
    await pumpWidgetInApp(
      tester,
      Column(children: [
        SecondaryButton(label: 'Annuler', onPressed: () {}),
        GhostButton(label: 'Se connecter', onPressed: () {}),
        DangerButton(label: 'Désactiver', onPressed: () {}),
      ]),
    );

    expect(find.widgetWithText(OutlinedButton, 'Annuler'), findsOneWidget);
    expect(find.widgetWithText(TextButton, 'Se connecter'), findsOneWidget);
    expect(find.widgetWithText(OutlinedButton, 'Désactiver'), findsOneWidget);
  });
}
