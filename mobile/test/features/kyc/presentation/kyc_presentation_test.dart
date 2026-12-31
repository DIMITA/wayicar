import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/domain/kyc_requirements.dart';
import 'package:wayicar/features/kyc/domain/kyc_status.dart';
import 'package:wayicar/features/kyc/presentation/kyc_presentation.dart';

import '../kyc_fakes.dart';
import '../kyc_fixtures.dart';

KycFile _file({
  String status = 'NOT_STARTED',
  bool canSubmit = false,
  List<String> missing = const ['IDENTITY', 'DRIVING_LICENCE', 'SELFIE'],
  List<Map<String, dynamic>> documents = const [],
  bool appealAllowed = false,
  String? appealDeadline,
  String? lockedUntil,
}) =>
    KycFile.fromJson(kycFileJson(
      status: status,
      canSubmit: canSubmit,
      missing: missing,
      documents: documents,
      appealAllowed: appealAllowed,
      appealDeadline: appealDeadline,
      lockedUntil: lockedUntil,
    ));

void main() {
  test('every status has a title and a message', () {
    for (final status in KycStatus.values) {
      final presentation = presentStatus(_file(status: status.apiName));
      expect(presentation.title, isNotEmpty, reason: status.name);
      expect(presentation.message, isNotEmpty, reason: status.name);
    }
  });

  test('lists the required documents when nothing has been sent', () {
    expect(
      presentStatus(_file()).message,
      contains('votre pièce d’identité, votre permis de conduire et un selfie'),
    );
  });

  group('primary action', () {
    test('starts an untouched file', () {
      expect(primaryActionOf(_file(), kycNow), KycHubAction.start);
    });

    test('resumes a file with documents still to provide', () {
      final file = _file(
        missing: ['SELFIE'],
        documents: [kycDocumentJson()],
      );
      expect(primaryActionOf(file, kycNow), KycHubAction.resume);
    });

    test('reviews a complete file before sending it', () {
      expect(primaryActionOf(_file(canSubmit: true, missing: []), kycNow), KycHubAction.review);
    });

    test('offers nothing while waiting, verified or closed', () {
      for (final status in ['MANUAL_REVIEW', 'APPEAL_PENDING', 'VERIFIED', 'SUSPENDED', 'REJECTED_FINAL']) {
        expect(primaryActionOf(_file(status: status, missing: []), kycNow), KycHubAction.none, reason: status);
      }
    });

    test('a verified user adds the document of a new role', () {
      final file = _file(status: 'VERIFIED', missing: ['DRIVING_LICENCE'], documents: [kycDocumentJson(status: 'ACCEPTED')]);
      expect(primaryActionOf(file, kycNow), KycHubAction.resume);
    });

    test('offers nothing while the journey is locked', () {
      expect(primaryActionOf(_file(lockedUntil: '2026-10-21T10:00:00.000Z'), kycNow), KycHubAction.none);
    });
  });

  group('appeal', () {
    test('is offered after a refusal when allowed and before the deadline', () {
      final file = _file(status: 'REJECTED', appealAllowed: true, appealDeadline: '2026-11-19T10:00:00.000Z');
      expect(canAppeal(file, kycNow), isTrue);
      expect(canAppeal(file, DateTime.utc(2026, 11, 20)), isFalse);
    });

    test('is not offered when the API forbids it', () {
      expect(canAppeal(_file(status: 'REJECTED'), kycNow), isFalse);
      expect(canAppeal(_file(status: 'REJECTED_FINAL', appealAllowed: true), kycNow), isFalse);
    });
  });

  test('a file in review announces the review time of the API', () {
    final presentation = presentStatus(
      _file(status: 'MANUAL_REVIEW'),
      requirements: KycRequirements.fromJson(kycRequirementsJson(reviewSlaHours: 48)),
    );
    expect(presentation.message, contains('Réponse sous 48 h'));
  });
}
