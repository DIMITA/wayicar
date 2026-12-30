import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/time_picker.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('an evening hour can be typed on a phone set to 12-hour time', (tester) async {
    tester.platformDispatcher.alwaysUse24HourFormatTestValue = false;
    addTearDown(tester.platformDispatcher.clearAlwaysUse24HourTestValue);
    TimeOfDay? picked;
    await pumpScreen(
      tester,
      Builder(
        builder: (context) => TextButton(
          onPressed: () async => picked = await pickTimeOfDay(
            context,
            initial: const TimeOfDay(hour: 8, minute: 0),
            help: 'Heure de remise',
          ),
          child: const Text('Choisir'),
        ),
      ),
    );

    await tester.tap(find.text('Choisir'));
    await tester.pumpAndSettle();
    expect(find.text('Heure de remise'), findsOneWidget);
    await tester.tap(find.byIcon(Icons.keyboard_outlined));
    await tester.pumpAndSettle();
    await tester.enterText(find.byWidgetPredicate((w) => w is TextField && w.controller?.text == '08'), '19');
    await tester.tap(find.text('Valider'));
    await tester.pumpAndSettle();

    expect(picked, const TimeOfDay(hour: 19, minute: 0));
  });
}
