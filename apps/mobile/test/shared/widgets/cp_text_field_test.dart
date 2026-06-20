import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_text_field.dart';
import 'package:carpool_mobile/shared/widgets/cp_stepper.dart';

void main() {
  testWidgets('CpTextField accepts input', (tester) async {
    final c = TextEditingController();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: CpTextField(label: 'Téléphone', controller: c,),
        ),
      ),
    );
    await tester.enterText(find.byType(TextField), '770000000');
    expect(c.text, '770000000');
  });

  testWidgets('CpStepper builds for step 2/3', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: CpStepper(currentStep: 2, totalSteps: 3,),
        ),
      ),
    );
    expect(find.byType(CpStepper), findsOneWidget);
  });
}
