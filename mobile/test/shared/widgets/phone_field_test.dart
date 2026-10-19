import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/shared/widgets/phone_field.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('shows the Bénin dial code by default', (tester) async {
    await pumpWidgetInApp(
      tester,
      PhoneField(controller: TextEditingController(), onCountryChanged: (_) {}),
    );

    expect(find.text('Numéro de téléphone'), findsOneWidget);
    expect(find.text('+229'), findsOneWidget);
  });

  testWidgets('lets the user pick another UEMOA country', (tester) async {
    UemoaCountry? picked;
    await pumpWidgetInApp(
      tester,
      PhoneField(controller: TextEditingController(), onCountryChanged: (c) => picked = c),
    );

    await tester.tap(find.bySemanticsLabel('Indicatif : Bénin +229'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sénégal'));
    await tester.pumpAndSettle();

    expect(picked, UemoaCountry.sn);
  });

  testWidgets('shows the validation error', (tester) async {
    await pumpWidgetInApp(
      tester,
      PhoneField(
        controller: TextEditingController(),
        onCountryChanged: (_) {},
        errorText: PhoneNumberValidator.invalidMessage,
      ),
    );

    expect(find.text(PhoneNumberValidator.invalidMessage), findsOneWidget);
  });
}
