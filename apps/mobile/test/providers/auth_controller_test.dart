import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/auth/application/auth_controller.dart';
import 'package:carpool_mobile/features/auth/domain/auth_state.dart';

void main() {
  test('AuthController transitions Unauth → OtpSent → Authenticated', () {
    final c = AuthController.fromTest();
    expect(c.state, isA<AuthUnauthenticated>());
    c.setOtpSent('+22995123456', 300);
    expect(c.state, isA<AuthOtpSent>());
    c.setAuthenticated(userId: 'u', firstName: 'Wilfried', kycStatus: 'pending', profileComplete: true);
    expect(c.state, isA<AuthAuthenticated>());
  });
}
