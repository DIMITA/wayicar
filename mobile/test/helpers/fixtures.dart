import 'package:wayicar/shared/models/app_user.dart';

Map<String, dynamic> userJson({
  String id = 'u1',
  String? email = 'awa@example.com',
  bool emailVerified = true,
  String firstName = 'Awa',
  String lastName = 'Diallo',
  List<String> roles = const ['DRIVER'],
  int completeness = 60,
  String? photoUrl,
  String? city = 'Cotonou',
}) =>
    {
      'id': id,
      'phone': '+2290197123456',
      'email': email,
      'emailVerified': emailVerified,
      'firstName': firstName,
      'lastName': lastName,
      'birthDate': '1994-03-12',
      'address': 'Rue 12, Fidjrossè',
      'city': city,
      'secondaryPhone': null,
      'photoUrl': photoUrl,
      'roles': roles,
      'status': 'ACTIVE',
      'language': 'fr',
      'profileCompleteness': completeness,
      'kycStatus': 'PENDING',
    };

AppUser sampleUser({
  List<String> roles = const ['DRIVER'],
  bool emailVerified = true,
  int completeness = 60,
}) =>
    AppUser.fromJson(userJson(roles: roles, emailVerified: emailVerified, completeness: completeness));

Map<String, dynamic> authJson({String access = 'a1', String refresh = 'r1'}) => {
      'accessToken': access,
      'refreshToken': refresh,
      'user': userJson(),
    };

Map<String, dynamic> settingsJson({bool sms = true}) => {
      'language': 'fr',
      'notificationChannels': {'push': true, 'sms': sms, 'whatsapp': true, 'email': false},
      'privacy': {'showPhoto': true, 'showCity': false},
      'gpsAllowed': false,
      'cookiesAccepted': true,
      'search': {'defaultCity': 'Cotonou'},
    };
