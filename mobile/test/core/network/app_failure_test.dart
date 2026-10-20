import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/app_failure.dart';

DioException _badResponse(int status, Object? data) {
  final options = RequestOptions(path: '/x');
  return DioException(
    requestOptions: options,
    type: DioExceptionType.badResponse,
    response: Response(requestOptions: options, statusCode: status, data: data),
  );
}

void main() {
  test('maps the API error body to code and French message', () {
    final failure = AppFailure.fromDioException(_badResponse(409, {
      'statusCode': 409,
      'code': 'PHONE_ALREADY_USED',
      'message': 'Ce numéro est déjà associé à un compte.',
    }));
    expect(failure.code, 'PHONE_ALREADY_USED');
    expect(failure.message, 'Ce numéro est déjà associé à un compte.');
    expect(failure.statusCode, 409);
    expect(failure.isNetwork, isFalse);
  });

  test('reads lockedUntil for a locked account', () {
    final failure = AppFailure.fromDioException(_badResponse(423, {
      'statusCode': 423,
      'code': 'ACCOUNT_LOCKED',
      'message': 'Votre compte a été temporairement verrouillé.',
      'lockedUntil': '2026-10-19T10:15:00.000Z',
    }));
    expect(failure.lockedUntil, DateTime.utc(2026, 10, 19, 10, 15));
  });

  test('keeps the error details and reads lockedUntil from them', () {
    final failure = AppFailure.fromDioException(_badResponse(429, {
      'statusCode': 429,
      'code': 'KYC_TEMPORARILY_LOCKED',
      'message': 'Trop de tentatives de vérification ont échoué.',
      'details': {'lockedUntil': '2026-10-21T10:00:00.000Z'},
    }));
    expect(failure.details, {'lockedUntil': '2026-10-21T10:00:00.000Z'});
    expect(failure.lockedUntil, DateTime.utc(2026, 10, 21, 10));
  });

  test('falls back to a generic message when the body is not the contract', () {
    final failure = AppFailure.fromDioException(_badResponse(500, '<html>'));
    expect(failure.code, AppFailure.unknownCode);
    expect(failure.message, AppFailure.unknownMessage);
    expect(failure.statusCode, 500);
  });

  test('maps connection errors to a network failure', () {
    final failure = AppFailure.fromDioException(DioException(
      requestOptions: RequestOptions(path: '/x'),
      type: DioExceptionType.connectionError,
    ));
    expect(failure.code, AppFailure.networkCode);
    expect(failure.isNetwork, isTrue);
    expect(failure.message, 'Connexion impossible. Vérifiez votre réseau puis réessayez.');
  });

  test('maps timeouts to a slow network failure', () {
    for (final type in [
      DioExceptionType.connectionTimeout,
      DioExceptionType.sendTimeout,
      DioExceptionType.receiveTimeout,
    ]) {
      final failure = AppFailure.fromDioException(
        DioException(requestOptions: RequestOptions(path: '/x'), type: type),
      );
      expect(failure.code, AppFailure.timeoutCode);
      expect(failure.isNetwork, isTrue);
      expect(failure.message, 'Le réseau est trop lent. Réessayez dans un instant.');
    }
  });

  group('OTP_RATE_LIMITED', () {
    const limited = AppFailure(
      code: 'OTP_RATE_LIMITED',
      message: 'Trop de codes demandés.',
      statusCode: 429,
      details: {'retryAfterSeconds': 42},
    );

    test('reads details.retryAfterSeconds', () {
      expect(limited.retryAfter, const Duration(seconds: 42));
      expect(const AppFailure(code: 'X', message: 'm').retryAfter, isNull);
    });

    test('the message says how long to wait', () {
      expect(failureMessageWithDelay(limited), 'Trop de codes demandés. Nouvel envoi possible dans 42 s.');
      expect(
        failureMessageWithDelay(const AppFailure(code: 'OTP_RATE_LIMITED', message: 'Trop de codes demandés.')),
        'Trop de codes demandés.',
      );
      expect(failureMessageWithDelay(const AppFailure(code: 'OTP_INVALID', message: 'Code faux.')), 'Code faux.');
    });
  });
}
