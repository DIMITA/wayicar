abstract final class AppConfig {
  /// Override with `--dart-define=API_BASE_URL=https://...`.
  static const apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3000',
  );

  static const connectTimeout = Duration(seconds: 15);
  static const receiveTimeout = Duration(seconds: 20);

  /// Mirrors the API setting `otp.resendCooldownSeconds`.
  static const otpResendCooldown = Duration(seconds: 60);
}
