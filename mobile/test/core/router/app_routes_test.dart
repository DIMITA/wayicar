import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';

void main() {
  test('auth screens are public, the rest needs a session', () {
    expect(AppRoutes.isPublic(AppRoutes.welcome), isTrue);
    expect(AppRoutes.isPublic(AppRoutes.registerRole), isTrue);
    expect(AppRoutes.isPublic(AppRoutes.loginSmsCode), isTrue);
    expect(AppRoutes.isPublic(AppRoutes.resetPassword), isTrue);
    expect(AppRoutes.isPublic(AppRoutes.profile), isFalse);
    expect(AppRoutes.isPublic(AppRoutes.settings), isFalse);
  });

  test('a signed-in user leaves the auth screens for home', () {
    expect(AppRoutes.redirectWhenSignedIn(AppRoutes.welcome), AppRoutes.home);
    expect(AppRoutes.redirectWhenSignedIn(AppRoutes.login), AppRoutes.home);
    expect(AppRoutes.redirectWhenSignedIn(AppRoutes.profile), isNull);
  });

  test('a user signed in by the sign-up lands on the confirmation', () {
    expect(AppRoutes.redirectWhenSignedIn(AppRoutes.registerRole), AppRoutes.registerDone);
    expect(AppRoutes.redirectWhenSignedIn(AppRoutes.registerDone), isNull);
  });
}
