import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_router.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';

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
  test('a visitor can browse the catalogue but not book', () {
    expect(AppRoutes.isOpenToVisitors(AppRoutes.explore), isTrue);
    expect(AppRoutes.isOpenToVisitors(AppRoutes.searchResults), isTrue);
    expect(AppRoutes.isOpenToVisitors(AppRoutes.catalogVehicle('v1')), isTrue);
    expect(AppRoutes.isOpenToVisitors(AppRoutes.compare), isTrue);
    expect(AppRoutes.isOpenToVisitors(AppRoutes.bookingRequest('v1')), isFalse);
    expect(AppRoutes.isOpenToVisitors('/explorer-fake'), isFalse);
    expect(AppRoutes.redirectWhenSignedIn(AppRoutes.searchResults), isNull);
  });

  test('a visitor lands on the welcome screen, a signed-in user on Explorer', () {
    expect(sessionRedirect(SessionStatus.unauthenticated, AppRoutes.catalogVehicle('v1')), isNull);
    expect(sessionRedirect(SessionStatus.unauthenticated, AppRoutes.bookingRequest('v1')), AppRoutes.welcome);
    expect(AppRoutes.initialFor(signedIn: false), AppRoutes.welcome);
    expect(AppRoutes.initialFor(signedIn: true), AppRoutes.explore);
  });
}
