import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/contracts/domain/contract_codes.dart';
import 'package:wayicar/features/contracts/domain/contract_models.dart';
import 'package:wayicar/features/contracts/domain/contract_rules.dart';

import '../contract_fixtures.dart';

ContractDocumentSummary doc({
  String status = 'TO_SIGN',
  String role = 'RENTER',
  List<String> awaiting = const ['RENTER', 'OWNER'],
  List<String> actions = const ['DOWNLOAD', 'SIGN', 'REFUSE'],
  String kind = 'CONTRACT',
  String number = 'CT-7K3M9QXA',
  int version = 1,
  String? deadline = '2026-11-02T15:00:00.000Z',
}) => ContractDocumentSummary.fromJson(
  documentJson(
    status: status,
    role: role,
    awaiting: awaiting,
    actions: actions,
    kind: kind,
    number: number,
    version: version,
    signatureDeadline: deadline,
  ),
);

void main() {
  group('consent', () {
    test('is the exact text the API keeps with the signature', () {
      expect(
        consentText(doc(version: 2)),
        'J’ai lu le document CT-7K3M9QXA (version 2, empreinte SHA-256 $sha) '
        'et j’accepte de le signer électroniquement.',
      );
    });
  });

  group('document label', () {
    test('names the kind, the number and the version', () {
      expect(documentLabel(doc()), 'Contrat CT-7K3M9QXA · version 1');
      expect(
        documentLabel(doc(kind: 'AMENDMENT', number: 'CT-7K3M9QXA-A1', version: 2)),
        'Avenant CT-7K3M9QXA-A1 · version 2',
      );
    });
  });

  group('where the signatures stand', () {
    test('my signature is awaited', () {
      expect(signatureStateLabel(doc()), 'Votre signature est attendue.');
    });

    test('only the other party is awaited', () {
      expect(
        signatureStateLabel(doc(status: 'PARTIALLY_SIGNED', awaiting: const ['OWNER'], actions: const ['DOWNLOAD'])),
        'Vous avez signé. En attente de la signature du propriétaire.',
      );
      expect(
        signatureStateLabel(
          doc(status: 'PARTIALLY_SIGNED', role: 'OWNER', awaiting: const ['RENTER'], actions: const []),
        ),
        'Vous avez signé. En attente de la signature du locataire.',
      );
    });

    test('signed, archived, closed', () {
      expect(signatureStateLabel(doc(status: 'SIGNED', awaiting: const [])), 'Signé par les deux parties.');
      expect(
        signatureStateLabel(doc(status: 'ARCHIVED', awaiting: const [])),
        'Signé par les deux parties et archivé.',
      );
      expect(
        signatureStateLabel(doc(status: 'REFUSED', awaiting: const [])),
        startsWith('La signature a été refusée.'),
      );
      expect(
        signatureStateLabel(doc(status: 'EXPIRED', awaiting: const [])),
        startsWith('Le délai de signature est dépassé.'),
      );
      expect(
        signatureStateLabel(doc(status: 'CANCELLED', awaiting: const [])),
        'Le processus de signature a été annulé.',
      );
      expect(
        signatureStateLabel(doc(status: 'SUPERSEDED', awaiting: const [])),
        'Cette version a été remplacée : elle ne se signe plus.',
      );
    });
  });

  group('deadline', () {
    test('shown while a signature is awaited', () {
      expect(signatureDeadlineOf(doc()), DateTime.utc(2026, 11, 2, 15));
      expect(signatureDeadlineOf(doc(status: 'ARCHIVED', awaiting: const [])), isNull);
      expect(signatureDeadlineOf(doc(deadline: null)), isNull);
    });
  });

  group('document to sign', () {
    BookingContract contract(List<Map<String, dynamic>> documents) =>
        BookingContract.fromJson(bookingContractJson(documents: documents));

    test('the contract first, then the amendments', () {
      final c = contract([
        documentJson(status: 'ARCHIVED', actions: const ['DOWNLOAD'], awaiting: const []),
        documentJson(id: 'd2', kind: 'AMENDMENT', sequence: 1),
      ]);
      expect(documentToSign(c)!.id, 'd2');
    });

    test('none when I have signed everything', () {
      final c = contract([
        documentJson(status: 'PARTIALLY_SIGNED', actions: const ['DOWNLOAD'], awaiting: const ['OWNER']),
      ]);
      expect(documentToSign(c), isNull);
      expect(documentToFollow(c)!.id, 'd1');
    });

    test('the document to open is the one blocking the departure', () {
      final c = contract([
        documentJson(status: 'ARCHIVED', actions: const ['DOWNLOAD'], awaiting: const []),
        documentJson(id: 'd2', kind: 'AMENDMENT', status: 'REFUSED', actions: const ['DOWNLOAD'], awaiting: const []),
      ]);
      expect(documentToFollow(c)!.id, 'd2');
    });
  });

  group('booking statuses with a contract', () {
    test('from the confirmation on', () {
      expect(hasContract(BookingStatus.confirmed), isTrue);
      expect(hasContract(BookingStatus.inProgress), isTrue);
      expect(hasContract(BookingStatus.completed), isTrue);
      expect(hasContract(BookingStatus.disputed), isTrue);
      expect(hasContract(BookingStatus.pendingPayment), isFalse);
      expect(hasContract(BookingStatus.cancelled), isFalse);
    });
  });

  group('signature failures', () {
    test('each API code leads to one remedy', () {
      expect(SignatureIssue.fromCode('OTP_INVALID'), SignatureIssue.wrongCode);
      expect(SignatureIssue.fromCode('CONTRACT_SIGNATURE_CODE_REQUIRED'), SignatureIssue.wrongCode);
      expect(SignatureIssue.fromCode('OTP_EXPIRED'), SignatureIssue.newCodeNeeded);
      expect(SignatureIssue.fromCode('OTP_TOO_MANY_ATTEMPTS'), SignatureIssue.newCodeNeeded);
      expect(SignatureIssue.fromCode('OTP_RATE_LIMITED'), SignatureIssue.tooManyCodes);
      expect(SignatureIssue.fromCode('CONTRACT_CONSENT_REQUIRED'), SignatureIssue.consent);
      expect(SignatureIssue.fromCode('CONTRACT_DOCUMENT_MISMATCH'), SignatureIssue.documentChanged);
      expect(SignatureIssue.fromCode('CONTRACT_VERSION_OBSOLETE'), SignatureIssue.obsoleteVersion);
      expect(SignatureIssue.fromCode('CONTRACT_SIGNATURE_EXPIRED'), SignatureIssue.closed);
      expect(SignatureIssue.fromCode('CONTRACT_ALREADY_SIGNED'), SignatureIssue.closed);
      expect(SignatureIssue.fromCode('CONTRACT_NOT_SIGNABLE'), SignatureIssue.closed);
      expect(SignatureIssue.fromCode('KYC_REQUIRED'), SignatureIssue.identity);
      expect(SignatureIssue.fromCode('CONTRACT_SIGNATURE_PHONE_MISSING'), SignatureIssue.phoneMissing);
      expect(SignatureIssue.fromCode('NETWORK_UNAVAILABLE'), SignatureIssue.other);
    });
  });

  group('list filter', () {
    test('status groups send the API statuses', () {
      expect(ContractStatusGroup.toSign.apiStatuses, 'TO_SIGN,PARTIALLY_SIGNED');
      expect(ContractStatusGroup.signed.apiStatuses, 'SIGNED,ARCHIVED');
      expect(ContractStatusGroup.closed.apiStatuses, 'REFUSED,EXPIRED,CANCELLED');
      expect(ContractStatusGroup.all.apiStatuses, isNull);
    });

    test('each filter has its own offline copy', () {
      expect(const ContractListFilter().key, 'ALL:all');
      expect(
        const ContractListFilter(kind: ContractKind.amendment, group: ContractStatusGroup.toSign).key,
        'AMENDMENT:toSign',
      );
    });
  });

  group('labels', () {
    test('generation reasons, amendment kinds and events never show a raw code', () {
      expect(generationReasonLabel('BOOKING_CHANGED'), 'Réservation modifiée');
      expect(amendmentKindLabel('EXTENSION'), 'Prolongation');
      expect(contractEventLabel('VIEWED'), 'Consulté');
      expect(contractEventLabel('NEW_EVENT'), 'New event');
    });
  });

  group('PDF file name', () {
    test('keeps a plain name', () {
      expect(safePdfFilename('CT-7K3M9QXA-signe.pdf', fallback: 'x'), 'CT-7K3M9QXA-signe.pdf');
    });

    test('never a path, never an odd character', () {
      expect(safePdfFilename('../../etc/passwd', fallback: 'x'), 'passwd.pdf');
      expect(safePdfFilename('a b?.pdf', fallback: 'x'), 'ab.pdf');
      expect(safePdfFilename('..', fallback: 'contrat-d1'), 'contrat-d1.pdf');
    });
  });
}
