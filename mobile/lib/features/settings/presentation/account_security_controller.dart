import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../../../shared/state/submission_state.dart';
import '../../auth/data/auth_providers.dart';
import '../../auth/presentation/session_controller.dart';
import '../data/settings_providers.dart';

/// Password change, global logout and deactivation (MFC-01D, MFC-01C).
class AccountSecurityController extends Notifier<SubmissionState> {
  @override
  SubmissionState build() => SubmissionState.idle;

  Future<bool> changePassword({required String current, required String next}) =>
      _run(() => ref.read(settingsRepositoryProvider).changePassword(current: current, next: next));

  Future<bool> deactivate(String password) async {
    final done = await _run(() => ref.read(settingsRepositoryProvider).deactivate(password));
    if (done) await ref.read(sessionControllerProvider.notifier).logout();
    return done;
  }

  /// The API has already closed every session.
  Future<bool> deleteAccount(String password) async {
    final done = await _run(() => ref.read(settingsRepositoryProvider).deleteAccount(password));
    if (done) ref.read(sessionControllerProvider.notifier).ended();
    return done;
  }

  Future<bool> logoutAll() async {
    final done = await _run(() => ref.read(authRepositoryProvider).logoutAll());
    if (done) ref.read(sessionControllerProvider.notifier).ended();
    return done;
  }

  Future<bool> _run(Future<Result<void>> Function() action) async {
    state = SubmissionState.submitting;
    final result = await action();
    if (!ref.mounted) return result is Success<void>;
    state = SubmissionState(failure: result is Failure<void> ? result.failure : null);
    return result is Success<void>;
  }
}

final accountSecurityControllerProvider =
    NotifierProvider.autoDispose<AccountSecurityController, SubmissionState>(
  AccountSecurityController.new,
);
