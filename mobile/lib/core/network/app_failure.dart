import 'package:dio/dio.dart';

import '../utils/remaining_time.dart';

/// A failure with a French message ready to display.
class AppFailure implements Exception {
  const AppFailure({
    required this.code,
    required this.message,
    this.statusCode,
    this.lockedUntil,
    this.details,
  });

  static const networkCode = 'NETWORK_UNAVAILABLE';
  static const timeoutCode = 'NETWORK_TIMEOUT';
  static const unknownCode = 'UNKNOWN';

  static const networkMessage = 'Connexion impossible. Vérifiez votre réseau puis réessayez.';
  static const timeoutMessage = 'Le réseau est trop lent. Réessayez dans un instant.';
  static const unknownMessage = 'Une erreur est survenue. Réessayez plus tard.';

  final String code;
  final String message;
  final int? statusCode;

  /// Set with ACCOUNT_LOCKED.
  final DateTime? lockedUntil;

  /// `details` of the API error body (e.g. KYC_REQUIRED, KYC_INCOMPLETE).
  final Map<String, dynamic>? details;

  bool get isNetwork => code == networkCode || code == timeoutCode;

  /// How long to wait before asking again (`details.retryAfterSeconds`,
  /// e.g. `429 OTP_RATE_LIMITED`).
  Duration? get retryAfter {
    final seconds = details?['retryAfterSeconds'];
    return seconds is num && seconds > 0 ? Duration(seconds: seconds.ceil()) : null;
  }

  factory AppFailure.fromDioException(DioException error) {
    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
        return const AppFailure(code: timeoutCode, message: timeoutMessage);
      case DioExceptionType.connectionError:
        return const AppFailure(code: networkCode, message: networkMessage);
      case DioExceptionType.badResponse:
        return _fromResponse(error.response);
      case DioExceptionType.badCertificate:
      case DioExceptionType.cancel:
      case DioExceptionType.unknown:
        return const AppFailure(code: unknownCode, message: unknownMessage);
    }
  }

  static AppFailure _fromResponse(Response<dynamic>? response) {
    final data = response?.data;
    if (data is Map && data['code'] is String && data['message'] is String) {
      final details = data['details'] is Map ? Map<String, dynamic>.from(data['details'] as Map) : null;
      final lockedUntil = data['lockedUntil'] ?? details?['lockedUntil'];
      return AppFailure(
        code: data['code'] as String,
        message: data['message'] as String,
        statusCode: response?.statusCode,
        lockedUntil: DateTime.tryParse(lockedUntil?.toString() ?? ''),
        details: details,
      );
    }
    return AppFailure(
      code: unknownCode,
      message: unknownMessage,
      statusCode: response?.statusCode,
    );
  }

  @override
  String toString() => 'AppFailure($code, $statusCode)';
}

/// The message, completed with the wait the API imposes when it gives one:
/// « Trop de codes demandés. Nouvel envoi possible dans 42 s. »
String failureMessageWithDelay(AppFailure failure) {
  final wait = failure.retryAfter;
  return wait == null ? failure.message : '${failure.message} Nouvel envoi possible dans ${formatRemaining(wait)}.';
}
