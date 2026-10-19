import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// A 403 `KYC_REQUIRED` from any module (booking, listing…).
@immutable
class KycRequiredEvent {
  const KycRequiredEvent({required this.message, this.purpose});

  final String message;

  /// `BOOKING` or `LISTING`.
  final String? purpose;
}

/// Lets the app send the user to the KYC journey wherever the API asks for it.
/// The request still fails so the calling screen keeps its own error handling.
class KycRequiredInterceptor extends Interceptor {
  KycRequiredInterceptor({required this.onKycRequired});

  static const code = 'KYC_REQUIRED';

  final void Function(KycRequiredEvent event) onKycRequired;

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    final data = err.response?.data;
    if (err.response?.statusCode == 403 && data is Map && data['code'] == code) {
      final details = data['details'];
      onKycRequired(KycRequiredEvent(
        message: data['message']?.toString() ?? '',
        purpose: details is Map ? details['purpose']?.toString() : null,
      ));
    }
    handler.next(err);
  }
}

class KycRequiredEvents {
  final _controller = StreamController<KycRequiredEvent>.broadcast();

  Stream<KycRequiredEvent> get stream => _controller.stream;

  void notify(KycRequiredEvent event) => _controller.add(event);

  Future<void> dispose() => _controller.close();
}

final kycRequiredEventsProvider = Provider<KycRequiredEvents>((ref) {
  final events = KycRequiredEvents();
  ref.onDispose(events.dispose);
  return events;
});
