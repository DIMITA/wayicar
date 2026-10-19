import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/phone_number_validator.dart';
import '../data/auth_providers.dart';
import 'session_controller.dart';

@immutable
class OtpLoginState {
  const OtpLoginState({this.phone, this.isSubmitting = false, this.failure});

  final String? phone;
  final bool isSubmitting;
  final AppFailure? failure;
}

/// « Recevoir un code par SMS » login option (FUNC-AUTH-004).
class OtpLoginController extends Notifier<OtpLoginState> {
  @override
  OtpLoginState build() => const OtpLoginState();

  Future<bool> requestCode({required String rawPhone, required UemoaCountry country}) async {
    final phone = const PhoneNumberValidator().normalize(rawPhone, country: country);
    if (phone == null) {
      state = const OtpLoginState(
        failure: AppFailure(code: 'PHONE_INVALID', message: PhoneNumberValidator.invalidMessage),
      );
      return false;
    }
    return _send(phone);
  }

  Future<bool> resendCode() async {
    final phone = state.phone;
    return phone == null ? false : _send(phone);
  }

  Future<bool> verifyCode(String code) async {
    final phone = state.phone;
    if (phone == null) return false;
    state = OtpLoginState(phone: phone, isSubmitting: true);
    final result = await ref.read(authRepositoryProvider).verifyLoginOtp(phone: phone, code: code);
    switch (result) {
      case Success():
        state = OtpLoginState(phone: phone);
        ref.read(sessionControllerProvider.notifier).signedIn();
        return true;
      case Failure(:final failure):
        state = OtpLoginState(phone: phone, failure: failure);
        return false;
    }
  }

  Future<bool> _send(String phone) async {
    state = OtpLoginState(phone: phone, isSubmitting: true);
    final result = await ref.read(authRepositoryProvider).requestLoginOtp(phone);
    state = OtpLoginState(
      phone: phone,
      failure: result is Failure<void> ? result.failure : null,
    );
    return result is Success<void>;
  }
}

final otpLoginControllerProvider =
    NotifierProvider<OtpLoginController, OtpLoginState>(OtpLoginController.new);
