import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/contracts/domain/contract_codes.dart';
import 'package:wayicar/features/contracts/domain/contract_models.dart';
import 'package:wayicar/shared/models/status_tone.dart';

import '../contract_fixtures.dart';

void main() {
  group('statuses', () {
    test('every API status has a French label and a tone', () {
      expect(ContractStatus.fromApi('TO_SIGN').label, 'À signer');
      expect(ContractStatus.fromApi('PARTIALLY_SIGNED').label, 'Signé en partie');
      expect(ContractStatus.fromApi('ARCHIVED').tone, StatusTone.success);
      expect(ContractStatus.fromApi('REFUSED').tone, StatusTone.danger);
      expect(ContractStatus.fromApi('SUPERSEDED').label, 'Version remplacée');
    });

    test('a status unknown to this version is not an error', () {
      expect(ContractStatus.fromApi('NEW_ONE'), ContractStatus.unknown);
      expect(ContractStatus.unknown.label, 'Statut inconnu');
    });

    test('pending and signed groups', () {
      expect(ContractStatus.toSign.isPending, isTrue);
      expect(ContractStatus.partiallySigned.isPending, isTrue);
      expect(ContractStatus.signed.isSigned, isTrue);
      expect(ContractStatus.archived.isSigned, isTrue);
      expect(ContractStatus.refused.isPending || ContractStatus.refused.isSigned, isFalse);
    });
  });

  group('document summary', () {
    test('parses the summary of the API', () {
      final document = ContractDocumentSummary.fromJson(
        documentJson(status: 'PARTIALLY_SIGNED', signatures: [signatureJson()], awaiting: const ['RENTER']),
      );
      expect(document.id, 'd1');
      expect(document.kind, ContractKind.contract);
      expect(document.number, 'CT-7K3M9QXA');
      expect(document.status, ContractStatus.partiallySigned);
      expect(document.sha256, sha);
      expect(document.signatureDeadline, DateTime.utc(2026, 11, 2, 15));
      expect(document.signatures.single.party, ContractParty.owner);
      expect(document.signatures.single.signerName, 'Koffi Mensah');
      expect(document.awaiting, {ContractParty.renter});
      expect(document.role, ContractParty.renter);
      expect(document.can(ContractDocumentAction.sign), isTrue);
      expect(document.signedBy(ContractParty.owner), isTrue);
      expect(document.signedBy(ContractParty.renter), isFalse);
      expect(document.raw['id'], 'd1');
    });

    test('ignores staff actions and unknown values', () {
      final document = ContractDocumentSummary.fromJson(
        documentJson(actions: const ['DOWNLOAD', 'RESEND', 'CANCEL', 'SOMETHING'], role: 'SUPPORT'),
      );
      expect(document.actions, {ContractDocumentAction.download});
      expect(document.role, isNull);
    });

    test('reads the integrity status when checked', () {
      expect(ContractDocumentSummary.fromJson(documentJson()).integrityStatus, isNull);
      expect(
        ContractDocumentSummary.fromJson(documentJson(integrityStatus: 'ANOMALY')).integrityStatus,
        IntegrityStatus.anomaly,
      );
    });
  });

  group('document detail', () {
    test('parses the text, the versions and an amendment', () {
      final document = ContractDocument.fromJson(
        documentDetailJson(kind: 'AMENDMENT', number: 'CT-7K3M9QXA-A1', amendment: amendmentJson()),
      );
      expect(document.summary.kind, ContractKind.amendment);
      expect(document.sections.first.title, 'Les parties');
      expect(document.sections.first.body, contains('\n'));
      expect(document.versions.single.version, 1);
      expect(document.amendment!.kind, 'EXTENSION');
      expect(document.amendment!.changes.single.label, 'Fin de location');
      expect(document.amendment!.changes.single.after, '05/11/2026 à 09:00');
      expect(document.raw['sections'], isNotNull);
    });
  });

  group('booking contract', () {
    test('parses the contract and its documents in order', () {
      final contract = BookingContract.fromJson(
        bookingContractJson(
          documents: [
            documentJson(status: 'ARCHIVED', actions: const ['DOWNLOAD'], awaiting: const []),
            documentJson(id: 'd2', kind: 'AMENDMENT', sequence: 1, number: 'CT-7K3M9QXA-A1'),
          ],
        ),
      );
      expect(contract.number, 'CT-7K3M9QXA');
      expect(contract.fullySigned, isFalse);
      expect(contract.documents.map((d) => d.id), ['d1', 'd2']);
      expect(contract.documents.last.kind, ContractKind.amendment);
    });
  });

  group('signature code, integrity, proof', () {
    test('signature code ticket', () {
      final ticket = SignatureCodeTicket.fromJson({'expiresInSeconds': 600, 'phoneMasked': '+229 01 ** ** 00 02'});
      expect(ticket.expiresIn, const Duration(minutes: 10));
      expect(ticket.phoneMasked, '+229 01 ** ** 00 02');
    });

    test('integrity', () {
      final integrity = ContractIntegrity.fromJson(integrityJson(signed: true));
      expect(integrity.status, IntegrityStatus.valid);
      expect(integrity.originalSha256, sha);
      expect(integrity.signedSha256, signedSha);
      expect(ContractIntegrity.fromJson(integrityJson()).signedSha256, isNull);
    });

    test('simplified proof file', () {
      final proof = ContractProof.fromJson(proofJson());
      expect(proof.renterName, 'Awa Koné');
      expect(proof.ownerVerified, isTrue);
      expect(proof.signatures.single.party, ContractParty.renter);
      expect(proof.signatures.single.method, 'SMS_OTP');
      expect(proof.sealedAt, DateTime.utc(2026, 10, 19, 10, 0, 1));
      expect(proof.retentionUntil, DateTime(2036, 10, 19));
      expect(proof.events.map((e) => e.type), ['GENERATED', 'SIGNED']);
      expect(proof.events.last.actor, ContractParty.renter);
      expect(proof.integrity, IntegrityStatus.valid);
    });
  });

  group('signature requirements', () {
    test('reads signature.otpRequired and signature.consentText', () {
      final document = ContractDocument.fromJson(documentDetailJson(otpRequired: false));
      expect(document.signature!.otpRequired, isFalse);
      expect(document.signature!.consentText, apiConsentText);
    });

    test('an older copy without signature has none', () {
      final document = ContractDocument.fromJson(documentDetailJson()..remove('signature'));
      expect(document.signature, isNull);
    });
  });
}
