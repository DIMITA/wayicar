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

  test('booking paths carry the dates and the change to pay', () {
    expect(AppRoutes.bookingRequest('v1'), '/booking/request/v1');
    final request = Uri.parse(AppRoutes.bookingRequest(
      'v1',
      startAt: DateTime.utc(2026, 11, 2, 9),
      endAt: DateTime.utc(2026, 11, 4, 9),
    ));
    expect(request.path, '/booking/request/v1');
    expect(request.queryParameters, {'startAt': '2026-11-02T09:00:00.000Z', 'endAt': '2026-11-04T09:00:00.000Z'});
    expect(AppRoutes.booking('b1'), '/bookings/b1');
    expect(AppRoutes.bookingPayment('b1'), '/booking/b1/payment');
    expect(AppRoutes.bookingPayment('b1', changeId: 'c1'), '/booking/b1/payment?changeId=c1');
    expect(AppRoutes.bookingInspection('b1', 'check-in'), '/booking/b1/inspection/check-in');
    expect(AppRoutes.bookingReturn('b1'), '/booking/b1/return');
    expect(AppRoutes.isPublic(AppRoutes.booking('b1')), isFalse);
  });

  test('an operation or a payout opens from its id alone', () {
    expect(AppRoutes.transaction('t1'), '/payments/transactions/t1');
    expect(AppRoutes.payout('po1'), '/payments/payouts/po1');
  });
}
