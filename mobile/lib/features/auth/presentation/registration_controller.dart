import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/email_validator.dart';
import '../../../core/utils/phone_number_validator.dart';
import '../../../shared/models/app_user.dart';
import '../data/auth_providers.dart';
import '../domain/registration_request.dart';
import 'session_controller.dart';

enum RegistrationStep { phone, otp, email, password, identity, terms, role }

@immutable
class RegistrationState {
  const RegistrationState({
    this.phone,
    this.country = UemoaCountry.bj,
    this.codeLifetime,
    this.registrationToken,
    this.email = '',
    this.password = '',
    this.firstName = '',
    this.lastName = '',
    this.termsAccepted = false,
    this.isSubmitting = false,
    this.failure,
  });

  final String? phone;
  final UemoaCountry country;
  final Duration? codeLifetime;
  final String? registrationToken;
  final String email;
  final String password;
  final String firstName;
  final String lastName;
  final bool termsAccepted;
  final bool isSubmitting;
  final AppFailure? failure;

  RegistrationState copyWith({
    String? phone,
    UemoaCountry? country,
    Duration? codeLifetime,
    String? registrationToken,
    String? email,
    String? password,
    String? firstName,
    String? lastName,
    bool? termsAccepted,
    bool? isSubmitting,
    AppFailure? failure,
    bool clearFailure = false,
  }) =>
      RegistrationState(
        phone: phone ?? this.phone,
        country: country ?? this.country,
        codeLifetime: codeLifetime ?? this.codeLifetime,
        registrationToken: registrationToken ?? this.registrationToken,
        email: email ?? this.email,
        password: password ?? this.password,
        firstName: firstName ?? this.firstName,
        lastName: lastName ?? this.lastName,
        termsAccepted: termsAccepted ?? this.termsAccepted,
        isSubmitting: isSubmitting ?? this.isSubmitting,
        failure: clearFailure ? null : (failure ?? this.failure),
      );
}

/// Drives the sign-up flow (MFC-01A) across its screens.
class RegistrationController extends Notifier<RegistrationState> {
  static const _phoneValidator = PhoneNumberValidator();

  static const _stepByErrorCode = {
    'EMAIL_INVALID': RegistrationStep.email,
    'EMAIL_ALREADY_USED': RegistrationStep.email,
    'PASSWORD_WEAK': RegistrationStep.password,
    'TERMS_NOT_ACCEPTED': RegistrationStep.terms,
    'REGISTRATION_TOKEN_INVALID': RegistrationStep.phone,
  };

  @override
  RegistrationState build() => const RegistrationState();

  void reset() => state = const RegistrationState();

  void clearFailure() => state = state.copyWith(clearFailure: true);

  Future<bool> sendCode({required String rawPhone, required UemoaCountry country}) async {
    final phone = _phoneValidator.normalize(rawPhone, country: country);
    if (phone == null) {
      state = state.copyWith(
        failure: const AppFailure(
          code: 'PHONE_INVALID',
          message: PhoneNumberValidator.invalidMessage,
        ),
      );
      return false;
    }
    state = RegistrationState(phone: phone, country: country, isSubmitting: true);
    return _startRegistration(phone);
  }

  Future<bool> resendCode() async {
    final phone = state.phone;
    if (phone == null) return false;
    state = state.copyWith(isSubmitting: true, clearFailure: true);
    return _startRegistration(phone);
  }

  Future<bool> verifyCode(String code) async {
    final phone = state.phone;
    if (phone == null) return false;
    state = state.copyWith(isSubmitting: true, clearFailure: true);
    final result = await ref.read(authRepositoryProvider).verifyRegistration(phone: phone, code: code);
    return _settle(result, (token) => state.copyWith(registrationToken: token));
  }

  void saveEmail(String email) => state = state.copyWith(email: normalizeEmail(email), clearFailure: true);

  void savePassword(String password) => state = state.copyWith(password: password, clearFailure: true);

  void saveIdentity({required String firstName, required String lastName}) => state = state.copyWith(
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        clearFailure: true,
      );

  void acceptTerms(bool accepted) => state = state.copyWith(termsAccepted: accepted, clearFailure: true);

  /// Returns null on success, otherwise the step the user must go back to.
  Future<RegistrationStep?> submit(Set<UserRole> roles) async {
    final token = state.registrationToken;
    if (token == null) return RegistrationStep.phone;
    if (!state.termsAccepted) return RegistrationStep.terms;
    if (roles.isEmpty) return RegistrationStep.role;

    state = state.copyWith(isSubmitting: true, clearFailure: true);
    final result = await ref.read(authRepositoryProvider).completeRegistration(RegistrationRequest(
          registrationToken: token,
          email: state.email,
          password: state.password,
          firstName: state.firstName,
          lastName: state.lastName,
          roles: roles,
        ));
    switch (result) {
      case Success():
        state = state.copyWith(isSubmitting: false, password: '');
        ref.read(sessionControllerProvider.notifier).signedIn();
        return null;
      case Failure(:final failure):
        state = state.copyWith(isSubmitting: false, failure: failure);
        return _stepByErrorCode[failure.code] ?? RegistrationStep.role;
    }
  }

  Future<bool> _startRegistration(String phone) async {
    final result = await ref.read(authRepositoryProvider).startRegistration(phone);
    return _settle(result, (lifetime) => state.copyWith(codeLifetime: lifetime));
  }

  bool _settle<T>(Result<T> result, RegistrationState Function(T value) onSuccess) {
    switch (result) {
      case Success(:final value):
        state = onSuccess(value).copyWith(isSubmitting: false);
        return true;
      case Failure(:final failure):
        state = state.copyWith(isSubmitting: false, failure: failure);
        return false;
    }
  }
}

final registrationControllerProvider =
    NotifierProvider<RegistrationController, RegistrationState>(RegistrationController.new);
