import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/screens/login_screen.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockAuthRepository auth;

  setUp(() => auth = MockAuthRepository());

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const LoginScreen(),
        overrides: [authRepositoryProvider.overrideWithValue(auth)],
        stubs: [AppRoutes.forgotPassword, AppRoutes.loginSms],
      );

  Finder loginButton() => find.widgetWithText(FilledButton, 'Se connecter');

  Future<void> fillIn(WidgetTester tester, {String identifier = '0197123456', String password = 'secret'}) async {
    await tester.enterText(find.byType(TextField).at(0), identifier);
    await tester.enterText(find.byType(TextField).at(1), password);
    await tester.pump();
  }

  void stubLogin(Result<AppUser> result) => when(
        () => auth.login(identifier: any(named: 'identifier'), password: any(named: 'password')),
      ).thenAnswer((_) async => result);

  testWidgets('enables login once both fields are filled', (tester) async {
    await pump(tester);
    expect(tester.widget<FilledButton>(loginButton()).onPressed, isNull);

    await fillIn(tester);

    expect(tester.widget<FilledButton>(loginButton()).onPressed, isNotNull);
  });

  testWidgets('signs in with the normalized phone', (tester) async {
    stubLogin(Success(sampleUser()));
    await pump(tester);

    await fillIn(tester, identifier: '01 97 12 34 56');
    await tester.tap(loginButton());
    await tester.pumpAndSettle();

    verify(() => auth.login(identifier: '+2290197123456', password: 'secret')).called(1);
    final container = ProviderScope.containerOf(tester.element(find.byType(LoginScreen)));
    expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
  });

  testWidgets('shows invalid credentials', (tester) async {
    stubLogin(const Failure(AppFailure(
      code: 'INVALID_CREDENTIALS',
      message: 'Identifiant ou mot de passe incorrect.',
    )));
    await pump(tester);

    await fillIn(tester);
    await tester.tap(loginButton());
    await tester.pumpAndSettle();

    expect(find.text('Identifiant ou mot de passe incorrect.'), findsOneWidget);
  });

  testWidgets('tells when a locked account can retry', (tester) async {
    stubLogin(Failure(AppFailure(
      code: 'ACCOUNT_LOCKED',
      message: 'Compte verrouillé temporairement.',
      lockedUntil: DateTime(2026, 10, 19, 10, 15),
    )));
    await pump(tester);

    await fillIn(tester);
    await tester.tap(loginButton());
    await tester.pumpAndSettle();

    expect(find.text('Compte verrouillé temporairement. Réessayez après 10h15.'), findsOneWidget);
  });

  testWidgets('explains a suspension', (tester) async {
    stubLogin(const Failure(AppFailure(code: 'ACCOUNT_SUSPENDED', message: 'Compte suspendu.')));
    await pump(tester);

    await fillIn(tester);
    await tester.tap(loginButton());
    await tester.pumpAndSettle();

    expect(
      find.text('Compte suspendu. Contactez l’assistance Wayicar pour en savoir plus.'),
      findsOneWidget,
    );
  });

  testWidgets('links to password recovery and SMS login', (tester) async {
    await pump(tester);

    await tester.tap(find.text('Mot de passe oublié ?'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.forgotPassword)), findsOneWidget);
  });

  testWidgets('offers the SMS code login', (tester) async {
    await pump(tester);

    await tester.tap(find.widgetWithText(OutlinedButton, 'Recevoir un code par SMS'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.loginSms)), findsOneWidget);
  });

  testWidgets('asks for the second code, then sends it', (tester) async {
    stubLogin(const Failure(AppFailure(code: 'MFA_REQUIRED', message: 'x')));
    when(() => auth.login(identifier: any(named: 'identifier'), password: any(named: 'password'), mfaCode: '123456'))
        .thenAnswer((_) async => Success(sampleUser()));
    await pump(tester);
    expect(find.text('Code de sécurité'), findsNothing);
    await fillIn(tester);
    await tester.tap(loginButton());
    await tester.pumpAndSettle();
    expect(tester.widget<FilledButton>(loginButton()).onPressed, isNull);
    await tester.enterText(find.byType(TextField).at(2), '123456');
    await tester.pumpAndSettle();
    await tester.tap(loginButton());
    await tester.pumpAndSettle();
    final container = ProviderScope.containerOf(tester.element(find.byType(LoginScreen)));
    expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
  });
}
