import 'package:wayicar/shared/models/app_user.dart';

Map<String, dynamic> userJson({
  String id = 'u1',
  String? email = 'awa@example.com',
  bool emailVerified = true,
  String? pendingEmail,
  String firstName = 'Awa',
  String lastName = 'Diallo',
  List<String> roles = const ['DRIVER'],
  int completeness = 60,
  String? photoUrl,
  String? city = 'Cotonou',
  String kycStatus = 'NOT_STARTED',
}) =>
    {
      'id': id,
      'phone': '+2290197123456',
      'email': email,
      'emailVerified': emailVerified,
      'pendingEmail': pendingEmail,
      'firstName': firstName,
      'lastName': lastName,
      'birthDate': '1994-03-12',
      'address': 'Rue 12, Fidjrossè',
      'city': city,
      'secondaryPhone': null,
      'photoUrl': photoUrl,
      'roles': roles,
      'status': 'ACTIVE',
      'createdAt': '2026-03-01T10:00:00.000Z',
      'language': 'fr',
      'profileCompleteness': completeness,
      'kycStatus': kycStatus,
    };

AppUser sampleUser({
  List<String> roles = const ['DRIVER'],
  bool emailVerified = true,
  String? pendingEmail,
  int completeness = 60,
  String? photoUrl,
  String kycStatus = 'NOT_STARTED',
}) =>
    AppUser.fromJson(userJson(
      roles: roles,
      emailVerified: emailVerified,
      pendingEmail: pendingEmail,
      completeness: completeness,
      photoUrl: photoUrl,
      kycStatus: kycStatus,
    ));

Map<String, dynamic> authJson({String access = 'a1', String refresh = 'r1'}) => {
      'accessToken': access,
      'refreshToken': refresh,
      'user': userJson(),
    };

Map<String, dynamic> settingsJson({bool sms = true}) => {
      'securityNotificationsMandatory': true,
      'language': 'fr',
      'notificationChannels': {'push': true, 'sms': sms, 'whatsapp': true, 'email': false},
      'privacy': {'showPhoto': true, 'showCity': false, 'showPresence': true},
      'gpsAllowed': false,
      'cookiesAccepted': true,
      'search': {'defaultCity': 'Cotonou'},
    };
