import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/idempotency.dart';

void main() {
  final uuidV4 = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');

  test('generates distinct UUID v4 keys the API accepts', () {
    final keys = {for (var i = 0; i < 200; i++) newIdempotencyKey()};

    expect(keys, hasLength(200));
    for (final key in keys) {
      expect(key, matches(uuidV4));
      expect(key.length, lessThanOrEqualTo(100));
    }
  });

  test('idempotencyHeaders carries the key under Idempotency-Key', () {
    expect(idempotencyHeaders('k-1'), {'Idempotency-Key': 'k-1'});
  });

  group('IdempotentAction', () {
    test('keeps one key for the same request until it succeeds', () {
      final action = IdempotentAction(generate: _counter());

      final first = action.keyFor('draft-A');
      expect(action.keyFor('draft-A'), first);

      action.succeeded();
      expect(action.keyFor('draft-A'), isNot(first));
    });

    test('takes a new key when the request changes', () {
      final action = IdempotentAction(generate: _counter());

      final first = action.keyFor('draft-A');

      expect(action.keyFor('draft-B'), isNot(first));
    });

    test('drops the key the API says was used for another request', () {
      final action = IdempotentAction(generate: _counter());
      final first = action.keyFor('draft-A');

      action.failed(const AppFailure(code: 'IDEMPOTENCY_KEY_REUSED', message: '', statusCode: 422));
      expect(action.keyFor('draft-A'), isNot(first));
    });

    test('keeps the key after a network failure: the first request may have landed', () {
      final action = IdempotentAction(generate: _counter());
      final first = action.keyFor('draft-A');

      action.failed(const AppFailure(code: AppFailure.networkCode, message: ''));
      expect(action.keyFor('draft-A'), first);
    });
  });
}

String Function() _counter() {
  var i = 0;
  return () => 'key-${i++}';
}
