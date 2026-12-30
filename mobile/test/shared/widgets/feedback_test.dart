import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/theme/app_sizes.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';
import 'package:wayicar/shared/widgets/feedback.dart';

import '../../helpers/pump_app.dart';

void main() {
  Future<Future<bool>> openConfirm(WidgetTester tester, {bool isDestructive = false}) async {
    late Future<bool> result;
    await pumpWidgetInApp(
      tester,
      Builder(
        builder: (context) => TextButton(
          onPressed: () => result = confirmAction(
            context,
            title: 'Se déconnecter ?',
            message: 'Vous devrez saisir à nouveau vos identifiants.',
            confirmLabel: 'Se déconnecter',
            isDestructive: isDestructive,
          ),
          child: const Text('Ouvrir'),
        ),
      ),
    );
    await tester.tap(find.text('Ouvrir'));
    await tester.pumpAndSettle();
    return result;
  }

  testWidgets('the confirmation uses the charter buttons, stacked at full width', (tester) async {
    await openConfirm(tester);

    final confirm = find.widgetWithText(PrimaryButton, 'Se déconnecter');
    final cancel = find.widgetWithText(SecondaryButton, 'Annuler');
    expect(confirm, findsOneWidget);
    expect(cancel, findsOneWidget);

    final confirmBox = tester.getRect(find.descendant(of: confirm, matching: find.byType(FilledButton)));
    final cancelBox = tester.getRect(find.descendant(of: cancel, matching: find.byType(OutlinedButton)));
    expect(confirmBox.height, AppSizes.buttonHeight);
    expect(cancelBox.height, AppSizes.buttonHeight);
    expect(cancelBox.width, confirmBox.width);
    expect(cancelBox.top, greaterThan(confirmBox.bottom));
  });

  testWidgets('a destructive confirmation uses the danger button', (tester) async {
    await openConfirm(tester, isDestructive: true);

    expect(find.widgetWithText(DangerButton, 'Se déconnecter'), findsOneWidget);
  });

  testWidgets('confirming answers true, cancelling answers false', (tester) async {
    var result = await openConfirm(tester);
    await tester.tap(find.text('Se déconnecter'));
    await tester.pumpAndSettle();
    expect(await result, isTrue);

    result = await openConfirm(tester);
    await tester.tap(find.text('Annuler'));
    await tester.pumpAndSettle();
    expect(await result, isFalse);
  });
}
