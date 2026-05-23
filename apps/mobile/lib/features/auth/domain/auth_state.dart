sealed class AuthState {
  const AuthState();
}

class AuthLoading extends AuthState { const AuthLoading(); }
class AuthUnauthenticated extends AuthState { const AuthUnauthenticated(); }
class AuthOtpSent extends AuthState {
  final String phone;
  final int expiresIn;
  const AuthOtpSent({required this.phone, required this.expiresIn});
}
class AuthAuthenticated extends AuthState {
  final String userId;
  final String? firstName;
  final String kycStatus; // pending | submitted | approved | rejected
  final bool profileComplete;
  const AuthAuthenticated({
    required this.userId,
    required this.firstName,
    required this.kycStatus,
    required this.profileComplete,
  });
}
