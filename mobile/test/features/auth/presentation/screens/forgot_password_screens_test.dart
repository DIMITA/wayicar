import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/forgot_password_controller.dart';
import 'package:wayicar/features/auth/presentation/screens/forgot_password_screen.dart';
import 'package:wayicar/features/auth/presentation/screens/reset_password_screen.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

const _neutral = 'Si un compte correspond, un code vient d’être envoyé.';

void main() {
  late MockAuthRepository auth;

  setUp(() {
    auth = MockAuthRepository();
    when(() => auth.forgotPassword(any())).thenAnswer((_) async => const Success(_neutral));
  });

  testWidgets('asks for the identifier then opens the reset step', (tester) async {
    await pumpScreen(
      tester,
      const ForgotPasswordScreen(),
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
      stubs: [AppRoutes.resetPassword],
    );
    final button = find.widgetWithText(FilledButton, 'Recevoir un code');
    expect(tester.widget<FilledButton>(button).onPressed, isNull);

    await tester.enterText(find.byType(TextField), 'Awa@Example.com');
    await tester.pump();
    await tester.tap(button);
    await tester.pumpAndSettle();

    verify(() => auth.forgotPassword('awa@example.com')).called(1);
    expect(find.text(stubFor(AppRoutes.resetPassword)), findsOneWidget);
  });

  group('reset step', () {
    Future<void> pump(WidgetTester tester) async {
      await pumpScreen(
        tester,
        const ResetPasswordScreen(),
        overrides: [authRepositoryProvider.overrideWithValue(auth)],
        stubs: [AppRoutes.login],
      );
      final container = ProviderScope.containerOf(tester.element(find.byType(ResetPasswordScreen)));
      await container.read(forgotPasswordControllerProvider.notifier).requestReset('awa@example.com');
      await tester.pump();
    }

    Finder resetButton() => find.widgetWithText(FilledButton, 'Réinitialiser le mot de passe');

    Future<void> fillIn(WidgetTester tester) async {
      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), '123456');
      await tester.enterText(fields.at(1), 'Baobab-2026!');
      await tester.enterText(fields.at(2), 'Baobab-2026!');
      await tester.pump();
    }

    testWidgets('shows the neutral message and requires code and valid password', (tester) async {
      await pump(tester);

      expect(find.text(_neutral), findsOneWidget);
      expect(tester.widget<FilledButton>(resetButton()).onPressed, isNull);
      await fillIn(tester);
      expect(tester.widget<FilledButton>(resetButton()).onPressed, isNotNull);
    });

    testWidgets('resets then goes back to the login', (tester) async {
      when(() => auth.resetPassword(
            identifier: any(named: 'identifier'),
            code: any(named: 'code'),
            newPassword: any(named: 'newPassword'),
          )).thenAnswer((_) async => const Success(null));
      await pump(tester);

      await fillIn(tester);
      await tester.tap(resetButton());
      await tester.pumpAndSettle();

      verify(() => auth.resetPassword(
            identifier: 'awa@example.com',
            code: '123456',
            newPassword: 'Baobab-2026!',
          )).called(1);
      expect(find.text(stubFor(AppRoutes.login)), findsOneWidget);
      expect(find.text('Mot de passe modifié. Connectez-vous avec le nouveau.'), findsOneWidget);
    });

    testWidgets('shows a rejected code', (tester) async {
      when(() => auth.resetPassword(
            identifier: any(named: 'identifier'),
            code: any(named: 'code'),
            newPassword: any(named: 'newPassword'),
          )).thenAnswer((_) async => const Failure(
                AppFailure(code: 'OTP_INVALID', message: 'Le code est incorrect.'),
              ));
      await pump(tester);

      await fillIn(tester);
      await tester.tap(resetButton());
      await tester.pumpAndSettle();

      expect(find.text('Le code est incorrect.'), findsOneWidget);
    });
  });
}
