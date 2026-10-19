import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/domain/registration_request.dart';
import 'package:wayicar/features/auth/presentation/registration_controller.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../helpers/fixtures.dart';
import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';

void main() {
  setUpAll(registerFallbacks);

  late MockAuthRepository auth;

  setUp(() => auth = MockAuthRepository());

  RegistrationController controllerOf(container) =>
      container.read(registrationControllerProvider.notifier) as RegistrationController;

  makeRegistrationContainer() =>
      makeContainer(overrides: [authRepositoryProvider.overrideWithValue(auth)]);

  Future<void> reachTerms(RegistrationController controller) async {
    when(() => auth.startRegistration(any()))
        .thenAnswer((_) async => const Success(Duration(minutes: 5)));
    when(() => auth.verifyRegistration(phone: any(named: 'phone'), code: any(named: 'code')))
        .thenAnswer((_) async => const Success('reg-1'));
    await controller.sendCode(rawPhone: '01 97 12 34 56', country: UemoaCountry.bj);
    await controller.verifyCode('123456');
    controller
      ..saveEmail(' Awa@Example.com ')
      ..savePassword('soleil-de-cotonou')
      ..saveIdentity(firstName: ' Awa ', lastName: 'Diallo')
      ..acceptTerms(true);
  }

  test('sendCode normalizes the phone to E.164 before calling the API', () async {
    when(() => auth.startRegistration(any()))
        .thenAnswer((_) async => const Success(Duration(minutes: 5)));
    final container = makeRegistrationContainer();

    final sent = await controllerOf(container).sendCode(
      rawPhone: '01 97 12 34 56',
      country: UemoaCountry.bj,
    );

    expect(sent, isTrue);
    verify(() => auth.startRegistration('+2290197123456')).called(1);
    final state = container.read(registrationControllerProvider);
    expect(state.phone, '+2290197123456');
    expect(state.codeLifetime, const Duration(minutes: 5));
  });

  test('sendCode refuses an invalid number without calling the API', () async {
    final container = makeRegistrationContainer();

    final sent = await controllerOf(container).sendCode(rawPhone: '123', country: UemoaCountry.bj);

    expect(sent, isFalse);
    verifyNever(() => auth.startRegistration(any()));
    expect(container.read(registrationControllerProvider).failure?.message,
        'Ce numéro de mobile n’est pas valide.');
  });

  test('sendCode exposes the API failure', () async {
    when(() => auth.startRegistration(any())).thenAnswer((_) async => const Failure(
          AppFailure(code: 'PHONE_ALREADY_USED', message: 'Ce numéro est déjà utilisé.'),
        ));
    final container = makeRegistrationContainer();

    final sent = await controllerOf(container).sendCode(
      rawPhone: '0197123456',
      country: UemoaCountry.bj,
    );

    expect(sent, isFalse);
    final state = container.read(registrationControllerProvider);
    expect(state.failure?.code, 'PHONE_ALREADY_USED');
    expect(state.isSubmitting, isFalse);
  });

  test('verifyCode stores the registration token', () async {
    final container = makeRegistrationContainer();
    final controller = controllerOf(container);
    await reachTerms(controller);

    expect(container.read(registrationControllerProvider).registrationToken, 'reg-1');
    verify(() => auth.verifyRegistration(phone: '+2290197123456', code: '123456')).called(1);
  });

  test('verifyCode exposes OTP_INVALID', () async {
    when(() => auth.startRegistration(any()))
        .thenAnswer((_) async => const Success(Duration(minutes: 5)));
    when(() => auth.verifyRegistration(phone: any(named: 'phone'), code: any(named: 'code')))
        .thenAnswer((_) async => const Failure(
              AppFailure(code: 'OTP_INVALID', message: 'Ce code est incorrect.'),
            ));
    final container = makeRegistrationContainer();
    final controller = controllerOf(container);
    await controller.sendCode(rawPhone: '0197123456', country: UemoaCountry.bj);

    expect(await controller.verifyCode('000000'), isFalse);
    expect(container.read(registrationControllerProvider).failure?.code, 'OTP_INVALID');
  });

  test('resendCode calls start again with the stored phone', () async {
    final container = makeRegistrationContainer();
    final controller = controllerOf(container);
    await reachTerms(controller);

    await controller.resendCode();

    verify(() => auth.startRegistration('+2290197123456')).called(2);
  });

  test('submit sends the collected data and signs in', () async {
    when(() => auth.completeRegistration(any())).thenAnswer((_) async => Success(sampleUser()));
    final container = makeRegistrationContainer();
    final controller = controllerOf(container);
    await reachTerms(controller);

    final outcome = await controller.submit({UserRole.driver, UserRole.owner});

    expect(outcome, isNull);
    final request = verify(() => auth.completeRegistration(captureAny())).captured.single
        as RegistrationRequest;
    expect(request.registrationToken, 'reg-1');
    expect(request.email, 'awa@example.com');
    expect(request.password, 'soleil-de-cotonou');
    expect(request.firstName, 'Awa');
    expect(request.roles, {UserRole.driver, UserRole.owner});
    expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
  });

  test('submit is refused while the terms are not accepted', () async {
    final container = makeRegistrationContainer();
    final controller = controllerOf(container);
    await reachTerms(controller);
    controller.acceptTerms(false);

    final outcome = await controller.submit({UserRole.driver});

    expect(outcome, RegistrationStep.terms);
    verifyNever(() => auth.completeRegistration(any()));
  });

  test('submit refuses an empty role selection', () async {
    final container = makeRegistrationContainer();
    final controller = controllerOf(container);
    await reachTerms(controller);

    expect(await controller.submit({}), RegistrationStep.role);
  });

  test('submit points to the step to fix after a server rejection', () async {
    final cases = {
      'EMAIL_ALREADY_USED': RegistrationStep.email,
      'EMAIL_INVALID': RegistrationStep.email,
      'PASSWORD_WEAK': RegistrationStep.password,
      'TERMS_NOT_ACCEPTED': RegistrationStep.terms,
      'REGISTRATION_TOKEN_INVALID': RegistrationStep.phone,
      'NETWORK_UNAVAILABLE': RegistrationStep.role,
    };
    for (final entry in cases.entries) {
      when(() => auth.completeRegistration(any())).thenAnswer(
        (_) async => Failure(AppFailure(code: entry.key, message: 'm')),
      );
      final container = makeRegistrationContainer();
      final controller = controllerOf(container);
      await reachTerms(controller);

      expect(await controller.submit({UserRole.driver}), entry.value, reason: entry.key);
      expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
    }
  });

  test('reset clears everything', () async {
    final container = makeRegistrationContainer();
    final controller = controllerOf(container);
    await reachTerms(controller);

    controller.reset();

    expect(container.read(registrationControllerProvider).phone, isNull);
    expect(container.read(registrationControllerProvider).registrationToken, isNull);
  });
}
