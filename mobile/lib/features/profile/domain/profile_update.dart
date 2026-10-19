import '../../../shared/models/app_user.dart';

/// Body of PATCH /me: only non-null fields are sent.
class ProfileUpdate {
  const ProfileUpdate({
    this.firstName,
    this.lastName,
    this.birthDate,
    this.address,
    this.city,
    this.secondaryPhone,
  });

  final String? firstName;
  final String? lastName;
  final DateTime? birthDate;
  final String? address;
  final String? city;
  final String? secondaryPhone;

  Map<String, dynamic> toJson() => {
        'firstName': ?firstName,
        'lastName': ?lastName,
        if (birthDate != null) 'birthDate': formatApiDate(birthDate!),
        'address': ?address,
        'city': ?city,
        'secondaryPhone': ?secondaryPhone,
      };
}
