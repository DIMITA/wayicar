class UserMe {
  final String id;
  final String phone;
  final String? firstName;
  final String? lastName;
  final String? photoUrl;
  final String? city;
  final String? role;
  final String kycStatus;
  final String locale;
  final bool profileComplete;

  const UserMe({
    required this.id,
    required this.phone,
    required this.kycStatus,
    required this.locale,
    required this.profileComplete,
    this.firstName,
    this.lastName,
    this.photoUrl,
    this.city,
    this.role,
  });

  factory UserMe.fromJson(Map<String, dynamic> json) => UserMe(
    id: json['id'] as String,
    phone: json['phone'] as String,
    firstName: json['firstName'] as String?,
    lastName: json['lastName'] as String?,
    photoUrl: json['photoUrl'] as String?,
    city: json['city'] as String?,
    role: json['role'] as String?,
    kycStatus: json['kycStatus'] as String,
    locale: json['locale'] as String,
    profileComplete: json['profileComplete'] as bool,
  );
}
