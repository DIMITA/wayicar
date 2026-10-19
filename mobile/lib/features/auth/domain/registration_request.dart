import '../../../shared/models/app_user.dart';

class RegistrationRequest {
  const RegistrationRequest({
    required this.registrationToken,
    required this.email,
    required this.password,
    required this.firstName,
    required this.lastName,
    required this.roles,
  });

  final String registrationToken;
  final String email;
  final String password;
  final String firstName;
  final String lastName;
  final Set<UserRole> roles;

  Map<String, dynamic> toJson() => {
        'registrationToken': registrationToken,
        'email': email,
        'password': password,
        'firstName': firstName,
        'lastName': lastName,
        'acceptTerms': true,
        'roles': roles.map((r) => r.apiName).toList(),
      };
}
