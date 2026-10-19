import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/otp_input.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('submits once the sixth digit is typed', (tester) async {
    final codes = <String>[];
    await pumpWidgetInApp(tester, OtpInput(onCompleted: codes.add));

    await tester.enterText(find.byType(TextField), '48273');
    await tester.pump();
    expect(codes, isEmpty);

    await tester.enterText(find.byType(TextField), '482731');
    await tester.pump();

    expect(codes, ['482731']);
    for (final digit in ['4', '8', '2', '7', '3', '1']) {
      expect(find.text(digit), findsOneWidget);
    }
  });

  testWidgets('keeps digits only and at most six', (tester) async {
    final codes = <String>[];
    await pumpWidgetInApp(tester, OtpInput(onCompleted: codes.add));

    await tester.enterText(find.byType(TextField), '12a3 45678');
    await tester.pump();

    expect(codes, ['123456']);
  });

  testWidgets('shows the error message', (tester) async {
    await pumpWidgetInApp(
      tester,
      OtpInput(onCompleted: (_) {}, errorText: 'Le code est incorrect.'),
    );

    expect(find.text('Le code est incorrect.'), findsOneWidget);
  });
}
