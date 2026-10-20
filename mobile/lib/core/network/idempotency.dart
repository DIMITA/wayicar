import 'dart:math';

import 'package:dio/dio.dart';

import 'app_failure.dart';

/// Double-submit protection (docs/api/MFC-03.md « Double envoi »): one key
/// per user action, sent unchanged on every retry of that action.
const idempotencyHeader = 'Idempotency-Key';

/// The first request with this key is still running: try again shortly.
const idempotencyInProgressCode = 'IDEMPOTENCY_REQUEST_IN_PROGRESS';

/// The key was used for a different request: a new one is needed.
const idempotencyKeyReusedCode = 'IDEMPOTENCY_KEY_REUSED';

final _random = Random.secure();

/// A random UUID v4.
String newIdempotencyKey() {
  final bytes = List<int>.generate(16, (_) => _random.nextInt(256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  final hex = bytes.map((byte) => byte.toRadixString(16).padLeft(2, '0')).join();
  return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-'
      '${hex.substring(16, 20)}-${hex.substring(20)}';
}

Map<String, String> idempotencyHeaders(String key) => {idempotencyHeader: key};

/// True when the API sent back the stored answer of a first request
/// (`Idempotent-Replayed: true`): nothing was created twice.
bool isIdempotentReplay(Response<dynamic> response) =>
    response.headers.value('idempotent-replayed')?.toLowerCase() == 'true';

/// True for a 409 telling that the first request with the key still runs.
bool isIdempotencyInProgress(Response<dynamic>? response) {
  final data = response?.data;
  return response?.statusCode == 409 && data is Map && data['code'] == idempotencyInProgressCode;
}

/// The key of one user action, kept while the same request is sent again
/// (a tap on « Réessayer » after a network failure may follow a first
/// request that did reach the server). Reset once the action succeeds, when
/// the request changes, or when the API refuses the key.
class IdempotentAction {
  IdempotentAction({String Function()? generate}) : _generate = generate ?? newIdempotencyKey;

  final String Function() _generate;
  String? _key;
  Object? _fingerprint;

  /// The key for the request identified by [fingerprint].
  String keyFor(Object fingerprint) {
    if (_key == null || _fingerprint != fingerprint) {
      _key = _generate();
      _fingerprint = fingerprint;
    }
    return _key!;
  }

  void succeeded() => _key = null;

  void failed(AppFailure failure) {
    if (failure.code == idempotencyKeyReusedCode) _key = null;
  }
}
