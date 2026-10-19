import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/photo_file_validator.dart';
import '../../../shared/models/app_user.dart';
import '../../auth/presentation/session_controller.dart';
import '../data/profile_providers.dart';
import '../domain/profile_repository.dart';
import '../domain/profile_update.dart';

/// The signed-in user. Shows the offline copy first, then refreshes.
class CurrentUserController extends AsyncNotifier<AppUser> {
  ProfileRepository get _repository => ref.read(profileRepositoryProvider);

  @override
  Future<AppUser> build() async {
    ref.watch(sessionControllerProvider);
    final cached = ref.watch(profileRepositoryProvider).cachedUser();
    if (cached != null) {
      unawaited(Future.microtask(refresh));
      return cached;
    }
    return switch (await _repository.fetchMe()) {
      Success(:final value) => value,
      Failure(:final failure) => throw failure,
    };
  }

  /// Keeps the current (possibly cached) user when offline.
  Future<AppFailure?> refresh() => _apply(_repository.fetchMe());

  Future<AppFailure?> updateProfile(ProfileUpdate update) => _apply(_repository.updateMe(update));

  Future<AppFailure?> uploadPhoto({required Uint8List bytes, required String fileName}) {
    final rejection = validateProfilePhoto(fileName: fileName, sizeInBytes: bytes.length);
    if (rejection != null) {
      final code = photoMediaType(fileName) == null ? 'FILE_TYPE_UNSUPPORTED' : 'FILE_TOO_LARGE';
      return Future.value(AppFailure(code: code, message: rejection));
    }
    return _apply(_repository.uploadPhoto(bytes: bytes, fileName: fileName));
  }

  Future<AppFailure?> becomeOwner() => _apply(_repository.addRole(UserRole.owner));

  Future<AppFailure?> requestEmailChange(String email) async =>
      _failureOf(await _repository.requestEmailChange(email));

  Future<AppFailure?> sendEmailVerification() async =>
      _failureOf(await _repository.sendEmailVerification());

  Future<AppFailure?> confirmEmail(String code) => _apply(_repository.confirmEmail(code));

  Future<AppFailure?> _apply(Future<Result<AppUser>> call) async {
    final result = await call;
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(value);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  AppFailure? _failureOf(Result<void> result) => result is Failure<void> ? result.failure : null;
}

final currentUserProvider =
    AsyncNotifierProvider<CurrentUserController, AppUser>(CurrentUserController.new);
