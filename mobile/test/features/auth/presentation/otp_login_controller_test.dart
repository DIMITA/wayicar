import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/otp_login_controller.dart';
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
    when(() => auth.requestLoginOtp(any())).thenAnswer((_) async => const Success(null));
  });

  OtpLoginController controller() => container.read(otpLoginControllerProvider.notifier);

  test('requests a code for the normalized phone', () async {
    expect(await controller().requestCode(rawPhone: '0197123456', country: UemoaCountry.bj), isTrue);

    verify(() => auth.requestLoginOtp('+2290197123456')).called(1);
    expect(container.read(otpLoginControllerProvider).phone, '+2290197123456');
  });

  test('verifies the code and signs in', () async {
    when(() => auth.verifyLoginOtp(phone: any(named: 'phone'), code: any(named: 'code')))
        .thenAnswer((_) async => Success(sampleUser()));
    await controller().requestCode(rawPhone: '0197123456', country: UemoaCountry.bj);

    expect(await controller().verifyCode('654321'), isTrue);

    verify(() => auth.verifyLoginOtp(phone: '+2290197123456', code: '654321')).called(1);
    expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
  });

  test('exposes OTP_EXPIRED', () async {
    when(() => auth.verifyLoginOtp(phone: any(named: 'phone'), code: any(named: 'code')))
        .thenAnswer((_) async => const Failure(AppFailure(
              code: 'OTP_EXPIRED',
              message: 'Ce code a expiré. Veuillez demander un nouveau code.',
            )));
    await controller().requestCode(rawPhone: '0197123456', country: UemoaCountry.bj);

    expect(await controller().verifyCode('654321'), isFalse);
    expect(container.read(otpLoginControllerProvider).failure?.code, 'OTP_EXPIRED');
  });
}
