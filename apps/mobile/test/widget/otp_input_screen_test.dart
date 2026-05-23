import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/auth/application/auth_controller.dart';
import 'package:carpool_mobile/features/auth/presentation/otp_input_screen.dart';

void main() {
  testWidgets('OtpInputScreen displays the phone from AuthOtpSent state', (tester) async {
    final container = ProviderContainer(overrides: [
      authControllerProvider.overrideWith((ref) {
        final c = AuthController.fromTest();
        c.setOtpSent('+22995123456', 300);
        return c;
      }),
    ],);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const MaterialApp(home: OtpInputScreen()),
      ),
    );
    expect(find.textContaining('+22995123456'), findsOneWidget);
  });
}
