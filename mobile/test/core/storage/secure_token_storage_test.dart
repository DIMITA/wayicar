import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/storage/token_storage.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late SecureTokenStorage storage;

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    storage = SecureTokenStorage(const FlutterSecureStorage());
  });

  test('is empty initially', () async {
    expect(await storage.readAccessToken(), isNull);
    expect(await storage.readRefreshToken(), isNull);
  });

  test('saves and reads both tokens', () async {
    await storage.saveTokens(const AuthTokens(accessToken: 'a', refreshToken: 'r'));

    expect(await storage.readAccessToken(), 'a');
    expect(await storage.readRefreshToken(), 'r');
  });

  test('clear removes both tokens', () async {
    await storage.saveTokens(const AuthTokens(accessToken: 'a', refreshToken: 'r'));
    await storage.clear();

    expect(await storage.readAccessToken(), isNull);
    expect(await storage.readRefreshToken(), isNull);
  });

  test('AuthTokens parses the API payload', () {
    expect(
      AuthTokens.fromJson({'accessToken': 'a', 'refreshToken': 'r', 'user': {}}),
      const AuthTokens(accessToken: 'a', refreshToken: 'r'),
    );
  });
}
