import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/registration_controller.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_code_screen.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockAuthRepository auth;

  setUp(() {
    auth = MockAuthRepository();
    when(() => auth.startRegistration(any()))
        .thenAnswer((_) async => const Success(Duration(minutes: 5)));
  });

  Future<void> pump(WidgetTester tester) async {
    await pumpScreen(
      tester,
      const RegistrationCodeScreen(),
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
      stubs: [AppRoutes.registerEmail],
    );
    final container = ProviderScope.containerOf(tester.element(find.byType(RegistrationCodeScreen)));
    await container
        .read(registrationControllerProvider.notifier)
        .sendCode(rawPhone: '0197123456', country: UemoaCountry.bj);
    await tester.pump();
  }

  testWidgets('reminds the number and counts down the resend', (tester) async {
    await pump(tester);

    expect(find.text('Entrez le code reçu'), findsOneWidget);
    expect(find.text('Code à 6 chiffres envoyé par SMS au +229 01 97 12 34 56.'), findsOneWidget);
    expect(find.text('Renvoyer le code dans 1:00'), findsOneWidget);
    expect(find.text('La vérification se lance dès que le 6ᵉ chiffre est saisi.'), findsOneWidget);
    expect(find.text('Recevoir plutôt sur WhatsApp'), findsNothing);
  });

  testWidgets('verifies on the sixth digit and moves to the email step', (tester) async {
    when(() => auth.verifyRegistration(phone: any(named: 'phone'), code: any(named: 'code')))
        .thenAnswer((_) async => const Success('reg-token'));
    await pump(tester);

    await tester.enterText(find.byType(TextField), '482731');
    await tester.pumpAndSettle();

    verify(() => auth.verifyRegistration(phone: '+2290197123456', code: '482731')).called(1);
    expect(find.text(stubFor(AppRoutes.registerEmail)), findsOneWidget);
  });

  testWidgets('shows a wrong code', (tester) async {
    when(() => auth.verifyRegistration(phone: any(named: 'phone'), code: any(named: 'code')))
        .thenAnswer((_) async => const Failure(
              AppFailure(code: 'OTP_INVALID', message: 'Le code est incorrect.'),
            ));
    await pump(tester);

    await tester.enterText(find.byType(TextField), '000000');
    await tester.pumpAndSettle();

    expect(find.text('Le code est incorrect.'), findsOneWidget);
    expect(find.text(stubFor(AppRoutes.registerEmail)), findsNothing);
  });
}
