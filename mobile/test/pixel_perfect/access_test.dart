import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/auth/presentation/screens/otp_login_phone_screen.dart';
import 'package:wayicar/features/auth/presentation/screens/welcome_screen.dart';
import 'package:wayicar/features/auth/presentation/widgets/code_step_view.dart';

import 'support/capture.dart';

void main() {
  testWidgets('02 · Bienvenue', (tester) async {
    await captureScreen(tester, name: '02-bienvenue', screen: const WelcomeScreen(), canPop: false);
  });

  testWidgets('03 · Connexion - numéro', (tester) async {
    await captureScreen(
      tester,
      name: '03-connexion-numero',
      screen: const OtpLoginPhoneScreen(),
      prepare: () => tester.enterText(find.byType(TextField), '01 97 12 34 56'),
    );
  });

  testWidgets('04 · Connexion - code', (tester) async {
    await captureScreen(
      tester,
      name: '04-connexion-code',
      screen: CodeStepView(
        phone: '+2290197123456',
        isSubmitting: false,
        onCompleted: (_) {},
        onResend: () async => null,
        onChangeNumber: () {},
      ),
      prepare: () async {
        await tester.enterText(find.byType(TextField), '4827');
        // Figma shows 0:42 left out of 1:00.
        await tester.pump(const Duration(seconds: 17, milliseconds: 500));
      },
    );
  });
}
