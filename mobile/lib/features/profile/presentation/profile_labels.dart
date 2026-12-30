import '../../../shared/models/app_user.dart';
import '../../kyc/domain/kyc_status.dart';

/// `kycStatus` of GET /me, shown on the profile row.
String kycStatusLabel(String? status) => KycStatus.fromApi(status).label;

String languageLabel(String code) => code == 'en' ? 'English' : 'Français';

/// « Identité vérifiée · membre depuis 2026 »
String identityLine(AppUser user) => [
      user.isIdentityVerified ? 'Identité vérifiée' : 'Identité non vérifiée',
      if (user.createdAt case final createdAt?) 'membre depuis ${createdAt.toLocal().year}',
    ].join(' · ');
