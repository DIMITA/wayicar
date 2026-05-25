import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/profile/domain/profile_step.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';

UserMe _userMe({String? firstName, String? lastName, String? photoUrl, String? city, String? role}) {
  return UserMe(
    id: 'u1',
    phone: '+221700000000',
    kycStatus: 'pending',
    locale: 'fr',
    firstName: firstName,
    lastName: lastName,
    photoUrl: photoUrl,
    city: city,
    role: role,
    profileComplete: firstName != null && lastName != null && photoUrl != null && city != null && role != null,
  );
}

void main() {
  test('all null → identity', () {
    expect(resolveProfileStep(_userMe()), ProfileStep.identity);
  });

  test('only firstName → identity (lastName missing)', () {
    expect(resolveProfileStep(_userMe(firstName: 'A')), ProfileStep.identity);
  });

  test('firstName + lastName → photo', () {
    expect(resolveProfileStep(_userMe(firstName: 'A', lastName: 'B')), ProfileStep.photo);
  });

  test('identity + photo → locationRole', () {
    expect(resolveProfileStep(_userMe(firstName: 'A', lastName: 'B', photoUrl: 'https://x/y')), ProfileStep.locationRole);
  });

  test('identity + photo + city only → locationRole (role missing)', () {
    expect(resolveProfileStep(_userMe(firstName: 'A', lastName: 'B', photoUrl: 'https://x/y', city: 'Dakar')), ProfileStep.locationRole);
  });

  test('all set → complete', () {
    expect(resolveProfileStep(_userMe(firstName: 'A', lastName: 'B', photoUrl: 'https://x/y', city: 'Dakar', role: 'guest')), ProfileStep.complete);
  });
}
