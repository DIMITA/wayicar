import '../../../core/network/result.dart';
import '../../../shared/models/app_user.dart';
import 'registration_request.dart';

abstract interface class AuthRepository {
  /// Sends the sign-up OTP; returns how long the code stays valid.
  Future<Result<Duration>> startRegistration(String phone);

  /// Returns the registration token proving the phone is verified.
  Future<Result<String>> verifyRegistration({required String phone, required String code});

  Future<Result<AppUser>> completeRegistration(RegistrationRequest request);

  Future<Result<AppUser>> login({required String identifier, required String password, String? mfaCode});

  Future<Result<void>> requestLoginOtp(String phone);

  Future<Result<AppUser>> verifyLoginOtp({required String phone, required String code});

  /// Returns the neutral message to display.
  Future<Result<String>> forgotPassword(String identifier);

  Future<Result<void>> resetPassword({
    required String identifier,
    required String code,
    required String newPassword,
  });

  /// Always clears the local session, even offline.
  Future<void> logout();

  Future<Result<void>> logoutAll();
}
