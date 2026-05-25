import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/providers.dart';
import '../domain/auth_state.dart';

export '../../../core/network/providers.dart' show secureStorageProvider;

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>((ref) {
  return AuthController(ref.watch(secureStorageProvider));
});

// Minimal SecureStorage-like interface for test injection
class _NullStorage extends _SecureStorageBase {
  @override
  Future<String?> readAccessToken() async => null;
  @override
  Future<String?> readRefreshToken() async => null;
  @override
  Future<void> saveTokens({required String access, required String refresh}) async {}
  @override
  Future<void> clear() async {}
}

// ignore_for_file: one_member_abstracts
abstract class _SecureStorageBase {
  Future<String?> readAccessToken();
  Future<String?> readRefreshToken();
  Future<void> saveTokens({required String access, required String refresh});
  Future<void> clear();
}

class AuthController extends StateNotifier<AuthState> {
  final dynamic _storage; // SecureStorage or _NullStorage

  AuthController(this._storage) : super(const AuthLoading()) {
    _bootstrap();
  }

  /// Named constructor for unit tests — starts in AuthUnauthenticated, skips _bootstrap().
  AuthController.fromTest() : _storage = _NullStorage(), super(const AuthUnauthenticated());

  Future<void> _bootstrap() async {
    final access = await _storage.readAccessToken() as String?;
    if (access == null) {
      state = const AuthUnauthenticated();
      return;
    }
    // Optimistic — full /users/me hydration happens in Task 5
    state = const AuthAuthenticated(
      userId: 'unknown',
      firstName: null,
      kycStatus: 'pending',
      profileComplete: false,
    );
  }

  void setOtpSent(String phone, int expiresIn) {
    state = AuthOtpSent(phone: phone, expiresIn: expiresIn);
  }

  void cancelOtp() {
    state = const AuthUnauthenticated();
  }

  void setAuthenticated({
    required String userId,
    required String? firstName,
    required String kycStatus,
    required bool profileComplete,
  }) {
    state = AuthAuthenticated(
      userId: userId,
      firstName: firstName,
      kycStatus: kycStatus,
      profileComplete: profileComplete,
    );
  }

  Future<void> logout() async {
    await _storage.clear();
    state = const AuthUnauthenticated();
  }
}
