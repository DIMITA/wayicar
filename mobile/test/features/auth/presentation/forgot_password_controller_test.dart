import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/forgot_password_controller.dart';

import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';

const _neutral =
    'Si un compte correspondant existe, des instructions de réinitialisation ont été envoyées.';

void main() {
  late MockAuthRepository auth;
  late ProviderContainer container;

  setUp(() {
    auth = MockAuthRepository();
    container = makeContainer(overrides: [authRepositoryProvider.overrideWithValue(auth)]);
  });

  ForgotPasswordController controller() =>
      container.read(forgotPasswordControllerProvider.notifier);

  test('requests a reset for the normalized identifier and keeps the neutral message', () async {
    when(() => auth.forgotPassword(any())).thenAnswer((_) async => const Success(_neutral));

    expect(await controller().requestReset(' 01 97 12 34 56 '), isTrue);

    verify(() => auth.forgotPassword('+2290197123456')).called(1);
    final state = container.read(forgotPasswordControllerProvider);
    expect(state.identifier, '+2290197123456');
    expect(state.neutralMessage, _neutral);
  });

  test('resets the password with the stored identifier', () async {
    when(() => auth.forgotPassword(any())).thenAnswer((_) async => const Success(_neutral));
    when(() => auth.resetPassword(
          identifier: any(named: 'identifier'),
          code: any(named: 'code'),
          newPassword: any(named: 'newPassword'),
        )).thenAnswer((_) async => const Success(null));
    await controller().requestReset('awa@example.com');

    expect(await controller().reset(code: '123456', newPassword: 'nouveau-secret-1'), isTrue);

    verify(() => auth.resetPassword(
          identifier: 'awa@example.com',
          code: '123456',
          newPassword: 'nouveau-secret-1',
        )).called(1);
  });

  test('exposes a reset failure', () async {
    when(() => auth.forgotPassword(any())).thenAnswer((_) async => const Success(_neutral));
    when(() => auth.resetPassword(
          identifier: any(named: 'identifier'),
          code: any(named: 'code'),
          newPassword: any(named: 'newPassword'),
        )).thenAnswer((_) async => const Failure(AppFailure(
          code: 'PASSWORD_WEAK',
          message: 'Le mot de passe ne respecte pas les critères de sécurité requis.',
        )));
    await controller().requestReset('awa@example.com');

    expect(await controller().reset(code: '123456', newPassword: 'x'), isFalse);
    expect(container.read(forgotPasswordControllerProvider).failure?.code, 'PASSWORD_WEAK');
  });
}
