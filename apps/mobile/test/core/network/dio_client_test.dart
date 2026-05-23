import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/storage/secure_storage.dart';
import 'package:carpool_mobile/core/network/dio_client.dart';

void main() {
  test('DioClient instantiates with the secure storage', () {
    final storage = SecureStorage();
    final client = DioClient(storage);
    expect(client.raw.options.baseUrl, isNotEmpty);
    expect(client.raw.options.headers['Content-Type'], 'application/json');
  });
}
