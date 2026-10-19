import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../auth/presentation/session_controller.dart';
import '../data/settings_providers.dart';
import '../domain/user_settings.dart';

/// MFC-01E settings, saved on each change with rollback on failure.
class SettingsController extends AsyncNotifier<UserSettings> {
  @override
  Future<UserSettings> build() async {
    ref.watch(sessionControllerProvider);
    return switch (await ref.watch(settingsRepositoryProvider).fetch()) {
      Success(:final value) => value,
      Failure(:final failure) => throw failure,
    };
  }

  Future<AppFailure?> change(UserSettings next) async {
    final previous = state.value;
    state = AsyncData(next);
    final result = await ref.read(settingsRepositoryProvider).update(next);
    return _settle(result, rollbackTo: previous);
  }

  Future<AppFailure?> reset() async {
    final result = await ref.read(settingsRepositoryProvider).reset();
    return _settle(result, rollbackTo: state.value);
  }

  AppFailure? _settle(Result<UserSettings> result, {UserSettings? rollbackTo}) {
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(value);
        return null;
      case Failure(:final failure):
        if (rollbackTo != null) state = AsyncData(rollbackTo);
        return failure;
    }
  }
}

final settingsControllerProvider =
    AsyncNotifierProvider<SettingsController, UserSettings>(SettingsController.new);
