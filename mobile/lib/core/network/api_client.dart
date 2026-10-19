import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_config.dart';
import '../storage/token_storage.dart';
import 'auth_interceptor.dart';
import 'kyc_required_interceptor.dart';
import 'retry_interceptor.dart';
import 'session_events.dart';
import 'token_refresher.dart';

BaseOptions _baseOptions(String baseUrl) => BaseOptions(
      baseUrl: baseUrl,
      connectTimeout: AppConfig.connectTimeout,
      receiveTimeout: AppConfig.receiveTimeout,
      contentType: Headers.jsonContentType,
      responseType: ResponseType.json,
    );

Dio createApiClient({
  required String baseUrl,
  required TokenStorage tokens,
  required void Function() onSessionExpired,
  void Function(KycRequiredEvent event)? onKycRequired,
}) {
  final refreshClient = Dio(_baseOptions(baseUrl));
  final dio = Dio(_baseOptions(baseUrl));
  dio.interceptors.addAll([
    AuthInterceptor(
      dio: dio,
      storage: tokens,
      refresh: (token) => refreshTokensWith(refreshClient, token),
      onSessionExpired: onSessionExpired,
    ),
    RetryInterceptor(dio: dio),
    if (onKycRequired != null) KycRequiredInterceptor(onKycRequired: onKycRequired),
    if (kDebugMode) LogInterceptor(requestBody: false, responseBody: false),
  ]);
  return dio;
}

final dioProvider = Provider<Dio>((ref) {
  final events = ref.watch(sessionEventsProvider);
  final dio = createApiClient(
    baseUrl: AppConfig.apiBaseUrl,
    tokens: ref.watch(tokenStorageProvider),
    onSessionExpired: events.notifyExpired,
    onKycRequired: ref.watch(kycRequiredEventsProvider).notify,
  );
  ref.onDispose(dio.close);
  return dio;
});
