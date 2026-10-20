import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_requirements.dart';

import '../kyc_fixtures.dart';

void main() {
  test('reads `GET /kyc/requirements`', () {
    final requirements = KycRequirements.fromJson(kycRequirementsJson(reviewSlaHours: 48, categories: ['B', 'BE']));

    expect(requirements.reviewSlaHours, 48);
    expect(requirements.acceptedLicenceCategories, {'B', 'BE'});
    expect(requirements.driverDocuments, [KycDocumentType.identity, KycDocumentType.drivingLicence, KycDocumentType.selfie]);
    expect(requirements.ownerDocuments, [KycDocumentType.identity, KycDocumentType.selfie]);
    expect(requirements.maxBytes, 8388608);
    expect(requirements.appealMaxCount, 1);
    expect(requirements.appealWindowDays, 30);
  });

  test('the selfie never takes a PDF', () {
    final requirements = KycRequirements.fromJson(kycRequirementsJson());

    expect(requirements.acceptsPdf(KycDocumentType.identity), isTrue);
    expect(requirements.acceptsPdf(KycDocumentType.selfie), isFalse);
    expect(requirements.formatsLabel(KycDocumentType.identity), 'JPEG, PNG, WebP ou PDF, 8 Mo maximum');
    expect(requirements.formatsLabel(KycDocumentType.selfie), 'JPEG, PNG ou WebP, 8 Mo maximum');
  });

  test('the defaults are those of the API settings (offline, never loaded)', () {
    const defaults = KycRequirements.defaults;
    expect(defaults.reviewSlaHours, 24);
    expect(defaults.acceptedLicenceCategories, {'B'});
    expect(defaults.toJson(), kycRequirementsJson());
  });

  test('round-trips through its JSON copy', () {
    final requirements = KycRequirements.fromJson(kycRequirementsJson(reviewSlaHours: 12));
    expect(KycRequirements.fromJson(requirements.toJson()).reviewSlaHours, 12);
  });
}
