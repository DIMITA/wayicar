import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/async_states.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('error view shows the message and retries', (tester) async {
    var retries = 0;
    await pumpWidgetInApp(
      tester,
      ErrorView(message: 'Connexion impossible.', onRetry: () => retries++),
    );

    expect(find.text('Connexion impossible.'), findsOneWidget);
    await tester.tap(find.text('Réessayer'));
    expect(retries, 1);
  });

  testWidgets('failure message is announced as an error', (tester) async {
    await pumpWidgetInApp(tester, const FailureMessage('Identifiants incorrects.'));

    expect(find.text('Identifiants incorrects.'), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('Erreur')), findsOneWidget);
  });

  testWidgets('loading view shows a progress indicator', (tester) async {
    await pumpWidgetInApp(tester, const SizedBox(height: 200, child: LoadingView()));

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
  });
}
