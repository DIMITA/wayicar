import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../helpers/fixtures.dart';

void main() {
  test('parses the API user', () {
    final user = AppUser.fromJson(userJson(roles: ['DRIVER', 'OWNER', 'ADMIN']));

    expect(user.id, 'u1');
    expect(user.phone, '+2290197123456');
    expect(user.birthDate, DateTime(1994, 3, 12));
    expect(user.roles, {UserRole.driver, UserRole.owner});
    expect(user.profileCompleteness, 60);
    expect(user.isOwner, isTrue);
  });

  test('round-trips through JSON for the offline cache', () {
    final user = AppUser.fromJson(userJson());
    expect(AppUser.fromJson(user.toJson()), user);
  });

  test('builds the display name and initials shown on the profile', () {
    final user = AppUser.fromJson(userJson(firstName: 'Boris', lastName: 'Sossou'));
    expect(user.displayName, 'Boris S.');
    expect(user.initials, 'BS');
  });

  test('clamps completeness to 0..100', () {
    expect(AppUser.fromJson(userJson(completeness: 140)).profileCompleteness, 100);
    expect(AppUser.fromJson(userJson(completeness: -3)).profileCompleteness, 0);
  });

  test('exposes the email awaiting confirmation', () {
    expect(AppUser.fromJson(userJson()).pendingEmail, isNull);
    expect(AppUser.fromJson(userJson(pendingEmail: 'new@example.com')).pendingEmail,
        'new@example.com');
  });

  test('knows when the identity is verified', () {
    expect(AppUser.fromJson(userJson(kycStatus: 'VERIFIED')).isIdentityVerified, isTrue);
    expect(AppUser.fromJson(userJson()).isIdentityVerified, isFalse);
  });

  test('maps roles to and from the API names', () {
    expect(UserRole.fromApi('OWNER'), UserRole.owner);
    expect(UserRole.fromApi('ADMIN'), isNull);
    expect(UserRole.driver.apiName, 'DRIVER');
  });
}
