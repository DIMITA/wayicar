import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/identifier.dart';
import '../data/auth_providers.dart';

@immutable
class ForgotPasswordState {
  const ForgotPasswordState({
    this.identifier,
    this.neutralMessage,
    this.isSubmitting = false,
    this.failure,
  });

  final String? identifier;
  final String? neutralMessage;
  final bool isSubmitting;
  final AppFailure? failure;

  ForgotPasswordState copyWith({bool? isSubmitting, AppFailure? failure}) => ForgotPasswordState(
        identifier: identifier,
        neutralMessage: neutralMessage,
        isSubmitting: isSubmitting ?? this.isSubmitting,
        failure: failure,
      );
}

/// MFC-01D-F02: the response never reveals whether an account exists.
class ForgotPasswordController extends Notifier<ForgotPasswordState> {
  @override
  ForgotPasswordState build() => const ForgotPasswordState();

  Future<bool> requestReset(String rawIdentifier) async {
    final identifier = normalizeIdentifier(rawIdentifier);
    state = ForgotPasswordState(identifier: identifier, isSubmitting: true);
    final result = await ref.read(authRepositoryProvider).forgotPassword(identifier);
    switch (result) {
      case Success(:final value):
        state = ForgotPasswordState(identifier: identifier, neutralMessage: value);
        return true;
      case Failure(:final failure):
        state = ForgotPasswordState(identifier: identifier, failure: failure);
        return false;
    }
  }

  Future<bool> reset({required String code, required String newPassword}) async {
    final identifier = state.identifier;
    if (identifier == null) return false;
    state = state.copyWith(isSubmitting: true);
    final result = await ref.read(authRepositoryProvider).resetPassword(
          identifier: identifier,
          code: code,
          newPassword: newPassword,
        );
    state = state.copyWith(
      isSubmitting: false,
      failure: result is Failure<void> ? result.failure : null,
    );
    return result is Success<void>;
  }
}

final forgotPasswordControllerProvider =
    NotifierProvider<ForgotPasswordController, ForgotPasswordState>(ForgotPasswordController.new);
