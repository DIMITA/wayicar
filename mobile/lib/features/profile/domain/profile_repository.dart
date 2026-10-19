import 'dart:typed_data';

import '../../../core/network/result.dart';
import '../../../shared/models/app_user.dart';
import 'profile_update.dart';

abstract interface class ProfileRepository {
  AppUser? cachedUser();

  Future<Result<AppUser>> fetchMe();

  Future<Result<AppUser>> updateMe(ProfileUpdate update);

  Future<Result<AppUser>> uploadPhoto({required Uint8List bytes, required String fileName});

  Future<Result<AppUser>> addRole(UserRole role);

  /// Sends a code to the new address; the email changes only after confirmation.
  Future<Result<void>> requestEmailChange(String email);

  Future<Result<void>> sendEmailVerification();

  Future<Result<AppUser>> confirmEmail(String code);
}
