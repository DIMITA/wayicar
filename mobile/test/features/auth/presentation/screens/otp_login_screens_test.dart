import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/otp_login_controller.dart';
import 'package:wayicar/features/auth/presentation/screens/otp_login_code_screen.dart';
import 'package:wayicar/features/auth/presentation/screens/otp_login_phone_screen.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/shared/widgets/feedback.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockAuthRepository auth;

  setUp(() {
    auth = MockAuthRepository();
    when(() => auth.requestLoginOtp(any())).thenAnswer((_) async => const Success(null));
  });

  testWidgets('phone step requests the code and opens the code step', (tester) async {
    await pumpScreen(
      tester,
      const OtpLoginPhoneScreen(),
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
      stubs: [AppRoutes.loginSmsCode],
    );

    expect(find.text('Connexion'), findsOneWidget);
    await tester.enterText(find.byType(TextField), '0197123456');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Recevoir le code par SMS'));
    await tester.pumpAndSettle();

    verify(() => auth.requestLoginOtp('+2290197123456')).called(1);
    expect(find.text(stubFor(AppRoutes.loginSmsCode)), findsOneWidget);
  });

  group('code step', () {
    Future<ProviderContainer> pump(WidgetTester tester) async {
      await pumpScreen(
        tester,
        const OtpLoginCodeScreen(),
        overrides: [authRepositoryProvider.overrideWithValue(auth)],
      );
      final container = ProviderScope.containerOf(tester.element(find.byType(OtpLoginCodeScreen)));
      await container
          .read(otpLoginControllerProvider.notifier)
          .requestCode(rawPhone: '0197123456', country: UemoaCountry.bj);
      await tester.pump();
      return container;
    }

    testWidgets('signs in on the sixth digit', (tester) async {
      when(() => auth.verifyLoginOtp(phone: any(named: 'phone'), code: any(named: 'code')))
          .thenAnswer((_) async => Success(sampleUser()));
      final container = await pump(tester);

      await tester.enterText(find.byType(TextField), '123456');
      await tester.pumpAndSettle();

      verify(() => auth.verifyLoginOtp(phone: '+2290197123456', code: '123456')).called(1);
      expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
    });

    testWidgets('shows an expired code', (tester) async {
      when(() => auth.verifyLoginOtp(phone: any(named: 'phone'), code: any(named: 'code')))
          .thenAnswer((_) async => const Failure(
                AppFailure(code: 'OTP_EXPIRED', message: 'Ce code a expiré. Demandez-en un nouveau.'),
              ));
      await pump(tester);

      await tester.enterText(find.byType(TextField), '123456');
      await tester.pumpAndSettle();

      expect(find.text('Ce code a expiré. Demandez-en un nouveau.'), findsOneWidget);
    });
  });

  testWidgets('phone step: WhatsApp is announced as coming soon', (tester) async {
    await pumpScreen(tester, const OtpLoginPhoneScreen(), overrides: [authRepositoryProvider.overrideWithValue(auth)]);

    await tester.tap(find.text('Recevoir le code sur WhatsApp'));
    await tester.pump();

    expect(find.text(comingSoonMessage), findsOneWidget);
    verifyNever(() => auth.requestLoginOtp(any()));
  });

  testWidgets('code step: WhatsApp is announced as coming soon', (tester) async {
    await pumpScreen(tester, const OtpLoginCodeScreen(), overrides: [authRepositoryProvider.overrideWithValue(auth)]);

    await tester.tap(find.text('Recevoir plutôt sur WhatsApp'));
    await tester.pump();

    expect(find.text(comingSoonMessage), findsOneWidget);
  });

  const limited = AppFailure(
    code: 'OTP_RATE_LIMITED',
    message: 'Trop de codes demandés.',
    statusCode: 429,
    details: {'retryAfterSeconds': 75},
  );

  testWidgets('phone step: a refused request says how long to wait', (tester) async {
    when(() => auth.requestLoginOtp(any())).thenAnswer((_) async => const Failure(limited));
    await pumpScreen(
      tester,
      const OtpLoginPhoneScreen(),
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
      stubs: [AppRoutes.loginSmsCode],
    );

    await tester.enterText(find.byType(TextField), '0197123456');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, 'Recevoir le code par SMS'));
    await tester.pumpAndSettle();

    expect(find.text('Trop de codes demandés. Nouvel envoi possible dans 1 min 15 s.'), findsOneWidget);
  });

  testWidgets('code step: a refused resend counts down the delay of the API', (tester) async {
    await pumpScreen(
      tester,
      const OtpLoginCodeScreen(),
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
    );
    final container = ProviderScope.containerOf(tester.element(find.byType(OtpLoginCodeScreen)));
    await container
        .read(otpLoginControllerProvider.notifier)
        .requestCode(rawPhone: '0197123456', country: UemoaCountry.bj);
    await tester.pump();
    when(() => auth.requestLoginOtp(any())).thenAnswer((_) async => const Failure(limited));

    await tester.pump(const Duration(seconds: 61));
    await tester.tap(find.text('Renvoyer le code'));
    await tester.pump();
    await tester.pump();

    expect(find.text('Renvoyer le code dans 1:15'), findsOneWidget);
    expect(find.text('Trop de codes demandés. Nouvel envoi possible dans 1 min 15 s.'), findsOneWidget);
  });
}
