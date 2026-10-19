import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/presentation/account_security_controller.dart';

import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';

void main() {
  late MockSettingsRepository settings;
  late MockAuthRepository auth;
  late ProviderContainer container;

  setUp(() {
    settings = MockSettingsRepository();
    auth = MockAuthRepository();
    when(() => auth.logout()).thenAnswer((_) async {});
    container = makeContainer(signedIn: true, overrides: [
      settingsRepositoryProvider.overrideWithValue(settings),
      authRepositoryProvider.overrideWithValue(auth),
    ]);
  });

  AccountSecurityController controller() =>
      container.read(accountSecurityControllerProvider.notifier);

  test('changePassword forwards to the repository', () async {
    when(() => settings.changePassword(current: any(named: 'current'), next: any(named: 'next')))
        .thenAnswer((_) async => const Success(null));

    expect(await controller().changePassword(current: 'old', next: 'nouveau-secret'), isTrue);
    verify(() => settings.changePassword(current: 'old', next: 'nouveau-secret')).called(1);
  });

  test('changePassword keeps CURRENT_PASSWORD_INVALID for display', () async {
    when(() => settings.changePassword(current: any(named: 'current'), next: any(named: 'next')))
        .thenAnswer((_) async => const Failure(AppFailure(
              code: 'CURRENT_PASSWORD_INVALID',
              message: 'Mot de passe actuel incorrect.',
            )));

    expect(await controller().changePassword(current: 'bad', next: 'nouveau-secret'), isFalse);
    expect(container.read(accountSecurityControllerProvider).failure?.code,
        'CURRENT_PASSWORD_INVALID');
  });

  test('deactivate signs out on success', () async {
    when(() => settings.deactivate(any())).thenAnswer((_) async => const Success(null));

    expect(await controller().deactivate('pwd'), isTrue);

    verify(() => auth.logout()).called(1);
    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });

  test('deactivate keeps the session when a reservation is active', () async {
    when(() => settings.deactivate(any())).thenAnswer((_) async => const Failure(AppFailure(
          code: 'ACTIVE_RESERVATION',
          message: 'Vous avez une réservation en cours.',
        )));

    expect(await controller().deactivate('pwd'), isFalse);
    expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
  });

  test('logoutAll ends the session on success', () async {
    when(() => auth.logoutAll()).thenAnswer((_) async => const Success(null));

    expect(await controller().logoutAll(), isTrue);
    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });
}
