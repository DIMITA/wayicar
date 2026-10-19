import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/domain/registration_request.dart';
import 'package:wayicar/features/auth/presentation/registration_controller.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_role_screen.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  setUpAll(registerFallbacks);

  late MockAuthRepository auth;

  setUp(() {
    auth = MockAuthRepository();
    when(() => auth.startRegistration(any()))
        .thenAnswer((_) async => const Success(Duration(minutes: 5)));
    when(() => auth.verifyRegistration(phone: any(named: 'phone'), code: any(named: 'code')))
        .thenAnswer((_) async => const Success('reg-token'));
  });

  Future<ProviderContainer> pump(WidgetTester tester) async {
    await pumpScreen(
      tester,
      const RegistrationRoleScreen(),
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
      stubs: [AppRoutes.registerDone, AppRoutes.registerEmail],
    );
    final container = ProviderScope.containerOf(tester.element(find.byType(RegistrationRoleScreen)));
    final controller = container.read(registrationControllerProvider.notifier);
    await controller.sendCode(rawPhone: '0197123456', country: UemoaCountry.bj);
    await controller.verifyCode('123456');
    controller
      ..saveEmail('awa@example.com')
      ..savePassword('Baobab-2026!')
      ..saveIdentity(firstName: 'Awa', lastName: 'Diallo')
      ..acceptTerms(true);
    await tester.pump();
    return container;
  }

  Finder createButton() => find.widgetWithText(FilledButton, 'Créer mon compte');

  testWidgets('offers the three roles and requires a choice', (tester) async {
    await pump(tester);

    expect(find.text('Conducteur'), findsOneWidget);
    expect(find.text('Propriétaire'), findsOneWidget);
    expect(find.text('Les deux'), findsOneWidget);
    expect(tester.widget<FilledButton>(createButton()).onPressed, isNull);
  });

  testWidgets('creates the account with both roles and signs in', (tester) async {
    when(() => auth.completeRegistration(any())).thenAnswer((_) async => Success(sampleUser()));
    final container = await pump(tester);

    await tester.tap(find.text('Les deux'));
    await tester.pump();
    await tester.tap(createButton());
    await tester.pumpAndSettle();

    final request = verify(() => auth.completeRegistration(captureAny())).captured.single
        as RegistrationRequest;
    expect(request.roles, {UserRole.driver, UserRole.owner});
    expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
    expect(find.text(stubFor(AppRoutes.registerDone)), findsOneWidget);
  });

  testWidgets('sends the user back to the step the API rejected', (tester) async {
    when(() => auth.completeRegistration(any())).thenAnswer((_) async => const Failure(
          AppFailure(code: 'EMAIL_ALREADY_USED', message: 'Cette adresse e-mail est déjà utilisée.'),
        ));
    await pump(tester);

    await tester.tap(find.text('Conducteur'));
    await tester.pump();
    await tester.tap(createButton());
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.registerEmail)), findsOneWidget);
  });

  testWidgets('stays on the role step for a network error', (tester) async {
    when(() => auth.completeRegistration(any())).thenAnswer((_) async => const Failure(
          AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage),
        ));
    await pump(tester);

    await tester.tap(find.text('Conducteur'));
    await tester.pump();
    await tester.tap(createButton());
    await tester.pumpAndSettle();

    expect(find.text(AppFailure.networkMessage), findsOneWidget);
  });
}
