import '../../kyc/domain/kyc_status.dart';

/// `kycStatus` of GET /me, shown on the profile row.
String kycStatusLabel(String? status) => KycStatus.fromApi(status).label;

String languageLabel(String code) => code == 'en' ? 'English' : 'Français';
