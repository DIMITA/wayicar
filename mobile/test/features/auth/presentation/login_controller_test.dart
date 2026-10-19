import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/login_controller.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';

import '../../../helpers/fixtures.dart';
import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';

void main() {
  late MockAuthRepository auth;
  late ProviderContainer container;

  setUp(() {
    auth = MockAuthRepository();
    container = makeContainer(overrides: [authRepositoryProvider.overrideWithValue(auth)]);
  });

  LoginController controller() => container.read(loginControllerProvider.notifier);

  test('logs in with an email and signs the session in', () async {
    when(() => auth.login(identifier: any(named: 'identifier'), password: any(named: 'password')))
        .thenAnswer((_) async => Success(sampleUser()));

    expect(await controller().login(identifier: ' Awa@Example.com ', password: 'pwd'), isTrue);

    verify(() => auth.login(identifier: 'awa@example.com', password: 'pwd')).called(1);
    expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
  });

  test('normalizes a local phone number to E.164', () async {
    when(() => auth.login(identifier: any(named: 'identifier'), password: any(named: 'password')))
        .thenAnswer((_) async => Success(sampleUser()));

    await controller().login(identifier: '01 97 12 34 56', password: 'pwd');

    verify(() => auth.login(identifier: '+2290197123456', password: 'pwd')).called(1);
  });

  test('keeps the failure for display', () async {
    when(() => auth.login(identifier: any(named: 'identifier'), password: any(named: 'password')))
        .thenAnswer((_) async => const Failure(AppFailure(
              code: 'INVALID_CREDENTIALS',
              message: 'Identifiant ou mot de passe incorrect.',
            )));

    expect(await controller().login(identifier: 'awa@example.com', password: 'x'), isFalse);

    final state = container.read(loginControllerProvider);
    expect(state.failure?.code, 'INVALID_CREDENTIALS');
    expect(state.isSubmitting, isFalse);
    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });

  test('describes a lockout with the unlock time', () {
    final failure = AppFailure(
      code: 'ACCOUNT_LOCKED',
      message: 'Votre compte a été temporairement verrouillé.',
      lockedUntil: DateTime(2026, 10, 19, 10, 15),
    );
    expect(loginFailureMessage(failure),
        'Votre compte a été temporairement verrouillé. Réessayez après 10h15.');
  });

  test('points suspended accounts to support', () {
    const failure = AppFailure(code: 'ACCOUNT_SUSPENDED', message: 'Votre compte est suspendu.');
    expect(loginFailureMessage(failure),
        'Votre compte est suspendu. Contactez l’assistance Wayicar pour en savoir plus.');
  });
}
