import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/resend_countdown.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('counts down then offers to resend', (tester) async {
    var resent = 0;
    await pumpWidgetInApp(
      tester,
      ResendCountdown(cooldown: const Duration(seconds: 42), onResend: () async {
        resent++;
        return null;
      }),
    );

    expect(find.text('Renvoyer le code dans 0:42'), findsOneWidget);
    await tester.pump(const Duration(seconds: 2));
    expect(find.text('Renvoyer le code dans 0:40'), findsOneWidget);

    await tester.pump(const Duration(seconds: 40));
    await tester.tap(find.text('Renvoyer le code'));
    await tester.pump();

    expect(resent, 1);
    expect(find.text('Renvoyer le code dans 0:42'), findsOneWidget);
  });

  testWidgets('waits the delay imposed by the API after a refused resend', (tester) async {
    await pumpWidgetInApp(
      tester,
      ResendCountdown(cooldown: const Duration(seconds: 1), onResend: () async => const Duration(seconds: 95)),
    );
    await tester.pump(const Duration(seconds: 1));

    await tester.tap(find.text('Renvoyer le code'));
    await tester.pump();

    expect(find.text('Renvoyer le code dans 1:35'), findsOneWidget);
  });

  testWidgets('starts with the wait still to run when given one', (tester) async {
    await pumpWidgetInApp(
      tester,
      ResendCountdown(
        cooldown: const Duration(seconds: 60),
        initialWait: const Duration(seconds: 12),
        onResend: () async => null,
      ),
    );

    expect(find.text('Renvoyer le code dans 0:12'), findsOneWidget);
  });
}
