import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/domain/kyc_status.dart';

import '../kyc_fixtures.dart';

void main() {
  group('KycStatus', () {
    test('parses every status of the contract', () {
      const api = [
        'NOT_STARTED', 'IN_PROGRESS', 'MANUAL_REVIEW', 'INFO_REQUIRED', 'VERIFIED', 'SUSPENDED',
        'EXPIRED', 'REJECTED', 'APPEAL_PENDING', 'REVOKED', 'REJECTED_FINAL', //
      ];
      expect(api.map(KycStatus.fromApi).map((s) => s.apiName), api);
    });

    test('falls back to not started for an unknown or missing status', () {
      expect(KycStatus.fromApi(null), KycStatus.notStarted);
      expect(KycStatus.fromApi('NEW_STATUS'), KycStatus.notStarted);
    });

    test('accepts documents only where the contract allows uploads', () {
      final accepting = KycStatus.values.where((s) => s.acceptsDocuments).toSet();
      expect(accepting, {
        KycStatus.notStarted,
        KycStatus.infoRequired,
        KycStatus.expired,
        KycStatus.rejected,
        KycStatus.revoked,
      });
    });

    test('waits for a decision while in review or appeal', () {
      final waiting = KycStatus.values.where((s) => s.isAwaitingDecision).toSet();
      expect(waiting, {KycStatus.inProgress, KycStatus.manualReview, KycStatus.appealPending});
    });
  });

  group('KycFile.fromJson', () {
    test('reads the example of GET /me/kyc', () {
      final file = KycFile.fromJson(kycFileJson(
        status: 'INFO_REQUIRED',
        documents: [kycDocumentJson(status: 'REJECTED')],
        missing: [],
        toReplace: ['IDENTITY'],
        requestedDocuments: ['IDENTITY'],
        userMessage: 'Le recto de votre CNI est flou.',
        submittedAt: '2026-10-19T10:00:00.000Z',
      ));

      expect(file.status, KycStatus.infoRequired);
      expect(file.requiredDocuments, KycDocumentType.values);
      expect(file.gaps.toReplace, [KycDocumentType.identity]);
      expect(file.requestedDocuments, [KycDocumentType.identity]);
      expect(file.userMessage, 'Le recto de votre CNI est flou.');
      final identity = file.documentOf(KycDocumentType.identity)!;
      expect(identity.kind, IdentityDocumentKind.nationalId);
      expect(identity.status, KycDocumentStatus.rejected);
      expect(identity.expiryDate, DateTime(2032, 2, 28));
      expect(identity.sides, [DocumentSide.front, DocumentSide.back]);
      expect(file.submittedAt, DateTime.utc(2026, 10, 19, 10));
    });

    test('reads the rejection, the appeal window and the lock', () {
      final file = KycFile.fromJson(kycFileJson(
        status: 'REJECTED',
        rejection: {'code': 'DOCUMENT_UNREADABLE', 'message': 'Document illisible.'},
        appealAllowed: true,
        appealDeadline: '2026-11-18T10:00:00.000Z',
        lockedUntil: '2026-10-21T10:00:00.000Z',
        expiresOn: '2032-02-28',
      ));

      expect(file.rejection?.message, 'Document illisible.');
      expect(file.appeal.allowed, isTrue);
      expect(file.appeal.deadline, DateTime.utc(2026, 11, 18, 10));
      expect(file.lockedUntil, DateTime.utc(2026, 10, 21, 10));
      expect(file.expiresOn, DateTime(2032, 2, 28));
    });

    test('round-trips through toJson for the offline copy', () {
      final file = KycFile.fromJson(readyKycFileJson());
      expect(KycFile.fromJson(file.toJson()).toJson(), file.toJson());
    });
  });

  group('KycFile.progressOf', () {
    test('describes each required document from the gaps and the document status', () {
      final file = KycFile.fromJson(kycFileJson(
        documents: [
          kycDocumentJson(status: 'REJECTED'),
          kycDocumentJson(type: 'SELFIE', kind: null, status: 'ACCEPTED'),
        ],
        missing: ['DRIVING_LICENCE'],
        toReplace: ['IDENTITY'],
      ));

      expect(file.progressOf(KycDocumentType.identity), DocumentProgress.toReplace);
      expect(file.progressOf(KycDocumentType.drivingLicence), DocumentProgress.toAdd);
      expect(file.progressOf(KycDocumentType.selfie), DocumentProgress.accepted);
    });

    test('flags expired documents and documents waiting for submission or review', () {
      final file = KycFile.fromJson(kycFileJson(
        documents: [
          kycDocumentJson(status: 'ACCEPTED'),
          kycDocumentJson(type: 'DRIVING_LICENCE', kind: null, status: 'IN_REVIEW'),
          kycDocumentJson(type: 'SELFIE', kind: null, status: 'DRAFT'),
        ],
        missing: [],
        expired: ['IDENTITY'],
      ));

      expect(file.progressOf(KycDocumentType.identity), DocumentProgress.expired);
      expect(file.progressOf(KycDocumentType.drivingLicence), DocumentProgress.inReview);
      expect(file.progressOf(KycDocumentType.selfie), DocumentProgress.ready);
    });

    test('lists the documents still to provide, in the required order', () {
      final file = KycFile.fromJson(kycFileJson(
        documents: [kycDocumentJson(type: 'DRIVING_LICENCE', kind: null)],
        missing: ['IDENTITY', 'SELFIE'],
      ));

      expect(file.documentsToProvide, [KycDocumentType.identity, KycDocumentType.selfie]);
    });
  });

  test('is locked only until lockedUntil', () {
    final file = KycFile.fromJson(kycFileJson(lockedUntil: '2026-10-21T10:00:00.000Z'));

    expect(file.isLockedAt(DateTime.utc(2026, 10, 21, 9)), isTrue);
    expect(file.isLockedAt(DateTime.utc(2026, 10, 21, 11)), isFalse);
  });

  test('accepts uploads when the status allows it and the file is not locked', () {
    final now = DateTime.utc(2026, 10, 20);
    expect(KycFile.fromJson(kycFileJson()).canUploadAt(now), isTrue);
    expect(KycFile.fromJson(kycFileJson(status: 'MANUAL_REVIEW')).canUploadAt(now), isFalse);
    // A verified owner who becomes a driver adds the licence only.
    expect(KycFile.fromJson(kycFileJson(status: 'VERIFIED', missing: ['DRIVING_LICENCE'])).canUploadAt(now), isTrue);
    expect(KycFile.fromJson(kycFileJson(status: 'VERIFIED', missing: [])).canUploadAt(now), isFalse);
    expect(
      KycFile.fromJson(kycFileJson(lockedUntil: '2026-10-21T00:00:00.000Z')).canUploadAt(now),
      isFalse,
    );
  });
}
