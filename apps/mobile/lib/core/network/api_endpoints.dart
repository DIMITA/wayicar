class ApiEndpoints {
  // For local dev: http://10.0.2.2:4000 (Android emulator) or http://localhost:4000 (iOS sim)
  // For prod: https://api.carpool.app
  static const baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:4000');

  static const requestOtp = '/auth/otp/request';
  static const verifyOtp  = '/auth/otp/verify';
  static const refresh    = '/auth/refresh';
  static const logout     = '/auth/logout';
  static const me         = '/users/me';
  static const deviceToken= '/users/me/device-token';
  static const kycSign    = '/kyc/upload-signature';
  static const kycSubmit  = '/kyc/submit';
  static const kycMe      = '/kyc/me';
}
