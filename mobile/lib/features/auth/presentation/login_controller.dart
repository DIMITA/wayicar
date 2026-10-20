import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/date_formats.dart';
import '../../../core/utils/identifier.dart';
import '../../../shared/state/submission_state.dart';
import '../data/auth_providers.dart';
import 'session_controller.dart';

/// Message displayed for a failed login, completed for lockout and suspension.
String loginFailureMessage(AppFailure failure) {
  final lockedUntil = failure.lockedUntil;
  if (failure.code == 'ACCOUNT_LOCKED' && lockedUntil != null) {
    return '${failure.message} Réessayez après ${formatTime(lockedUntil.toLocal())}.';
  }
  if (failure.code == 'ACCOUNT_SUSPENDED') {
    return '${failure.message} Contactez l’assistance Wayicar pour en savoir plus.';
  }
  return failureMessageWithDelay(failure);
}

class LoginController extends Notifier<SubmissionState> {
  @override
  SubmissionState build() => SubmissionState.idle;

  Future<bool> login({required String identifier, required String password}) async {
    state = SubmissionState.submitting;
    final result = await ref.read(authRepositoryProvider).login(
          identifier: normalizeIdentifier(identifier),
          password: password,
        );
    switch (result) {
      case Success():
        state = SubmissionState.idle;
        ref.read(sessionControllerProvider.notifier).signedIn();
        return true;
      case Failure(:final failure):
        state = SubmissionState(failure: failure);
        return false;
    }
  }
}

final loginControllerProvider =
    NotifierProvider.autoDispose<LoginController, SubmissionState>(LoginController.new);
