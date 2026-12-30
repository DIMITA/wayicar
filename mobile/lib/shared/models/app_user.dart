import 'package:flutter/foundation.dart';

enum UserRole {
  driver('DRIVER', 'Conducteur'),
  owner('OWNER', 'Propriétaire');

  const UserRole(this.apiName, this.label);

  final String apiName;
  final String label;

  static UserRole? fromApi(String value) {
    for (final role in values) {
      if (role.apiName == value) return role;
    }
    return null;
  }
}

@immutable
class AppUser {
  const AppUser({
    required this.id,
    required this.phone,
    required this.email,
    required this.emailVerified,
    this.pendingEmail,
    required this.firstName,
    required this.lastName,
    required this.birthDate,
    required this.address,
    required this.city,
    required this.secondaryPhone,
    required this.photoUrl,
    required this.roles,
    required this.status,
    required this.language,
    required this.profileCompleteness,
    required this.kycStatus,
    this.createdAt,
  });

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
        id: json['id'] as String,
        phone: json['phone'] as String,
        email: json['email'] as String?,
        emailVerified: json['emailVerified'] as bool? ?? false,
        pendingEmail: json['pendingEmail'] as String?,
        firstName: json['firstName'] as String? ?? '',
        lastName: json['lastName'] as String? ?? '',
        birthDate: _parseDate(json['birthDate'] as String?),
        address: json['address'] as String?,
        city: json['city'] as String?,
        secondaryPhone: json['secondaryPhone'] as String?,
        photoUrl: json['photoUrl'] as String?,
        roles: ((json['roles'] as List?) ?? const [])
            .map((r) => UserRole.fromApi(r.toString()))
            .whereType<UserRole>()
            .toSet(),
        status: json['status'] as String? ?? 'ACTIVE',
        language: json['language'] as String? ?? 'fr',
        profileCompleteness: ((json['profileCompleteness'] as num?) ?? 0).toInt().clamp(0, 100),
        kycStatus: json['kycStatus'] as String?,
        createdAt: DateTime.tryParse(json['createdAt']?.toString() ?? ''),
      );

  final String id;
  final String phone;
  final String? email;
  final bool emailVerified;

  /// New address waiting for its confirmation code.
  final String? pendingEmail;
  final String firstName;
  final String lastName;
  final DateTime? birthDate;
  final String? address;
  final String? city;
  final String? secondaryPhone;
  final String? photoUrl;
  final Set<UserRole> roles;
  final String status;
  final String language;
  final int profileCompleteness;
  final String? kycStatus;

  /// Null when the API is older than the app.
  final DateTime? createdAt;

  bool get isOwner => roles.contains(UserRole.owner);

  bool get isIdentityVerified => kycStatus == 'VERIFIED';

  String get displayName {
    final initial = lastName.isEmpty ? '' : ' ${lastName[0].toUpperCase()}.';
    return '$firstName$initial'.trim();
  }

  String get initials {
    final first = firstName.isEmpty ? '' : firstName[0];
    final last = lastName.isEmpty ? '' : lastName[0];
    return '$first$last'.toUpperCase();
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'phone': phone,
        'email': email,
        'emailVerified': emailVerified,
        'pendingEmail': pendingEmail,
        'firstName': firstName,
        'lastName': lastName,
        'birthDate': birthDate == null ? null : formatApiDate(birthDate!),
        'address': address,
        'city': city,
        'secondaryPhone': secondaryPhone,
        'photoUrl': photoUrl,
        'roles': roles.map((r) => r.apiName).toList(),
        'status': status,
        'language': language,
        'profileCompleteness': profileCompleteness,
        'kycStatus': kycStatus,
        'createdAt': createdAt?.toUtc().toIso8601String(),
      };

  @override
  bool operator ==(Object other) =>
      other is AppUser &&
      setEquals(other.roles, roles) &&
      mapEquals(other._scalarFields(), _scalarFields());

  Map<String, dynamic> _scalarFields() => toJson()..remove('roles');

  @override
  int get hashCode => Object.hash(id, email, firstName, lastName, profileCompleteness);
}

/// YYYY-MM-DD, as expected by PATCH /me.
String formatApiDate(DateTime date) =>
    '${date.year.toString().padLeft(4, '0')}-'
    '${date.month.toString().padLeft(2, '0')}-'
    '${date.day.toString().padLeft(2, '0')}';

DateTime? _parseDate(String? value) {
  if (value == null) return null;
  final parsed = DateTime.tryParse(value);
  return parsed == null ? null : DateTime(parsed.year, parsed.month, parsed.day);
}
