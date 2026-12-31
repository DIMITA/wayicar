import 'package:flutter/foundation.dart';

import '../../../shared/models/sms_code_ticket.dart';
import 'contract_codes.dart';
import '../../../shared/data/file_download.dart';

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

String _string(Object? value) => value?.toString() ?? '';

String? _optional(Object? value) => value?.toString();

DateTime? _instant(Object? value) => value == null ? null : DateTime.tryParse(value.toString());

final _epoch = DateTime.fromMillisecondsSinceEpoch(0, isUtc: true);

Map<String, dynamic> _map(Object? value) => value is Map<String, dynamic> ? value : const {};

List<Map<String, dynamic>> _maps(Object? value) =>
    value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];

/// One signature as the summary shows it.
@immutable
class ContractSignature {
  const ContractSignature({required this.party, required this.signerName, required this.signedAt});

  factory ContractSignature.fromJson(Map<String, dynamic> json) => ContractSignature(
    party: ContractParty.fromApi(json['party']),
    signerName: _string(json['signerName']),
    signedAt: _instant(json['signedAt']) ?? _epoch,
  );

  final ContractParty? party;
  final String signerName;
  final DateTime signedAt;
}

/// A document of `GET /bookings/:id/contract` or `GET /me/contracts`.
/// [raw] feeds the offline copy.
@immutable
class ContractDocumentSummary {
  const ContractDocumentSummary({
    required this.raw,
    required this.id,
    required this.contractId,
    required this.bookingId,
    required this.bookingReference,
    required this.kind,
    required this.sequence,
    required this.version,
    required this.number,
    required this.title,
    required this.status,
    required this.sha256,
    required this.generatedAt,
    required this.generationReason,
    required this.signatures,
    required this.awaiting,
    required this.actions,
    this.signedSha256,
    this.signatureDeadline,
    this.signedAt,
    this.sealedAt,
    this.refusedAt,
    this.refusalReason,
    this.expiredAt,
    this.cancelledAt,
    this.supersededAt,
    this.retentionUntil,
    this.integrityStatus,
    this.role,
  });

  factory ContractDocumentSummary.fromJson(Map<String, dynamic> json) => ContractDocumentSummary(
    raw: json,
    id: _string(json['id']),
    contractId: _string(json['contractId']),
    bookingId: _string(json['bookingId']),
    bookingReference: _string(json['bookingReference']),
    kind: ContractKind.fromApi(json['kind']),
    sequence: _int(json['sequence']),
    version: _int(json['version']),
    number: _string(json['number']),
    title: _string(json['title']),
    status: ContractStatus.fromApi(json['status']),
    sha256: _string(json['sha256']),
    signedSha256: _optional(json['signedSha256']),
    generatedAt: _instant(json['generatedAt']) ?? _epoch,
    generationReason: _string(json['generationReason']),
    signatureDeadline: _instant(json['signatureDeadline']),
    signatures: _maps(json['signatures']).map(ContractSignature.fromJson).toList(),
    awaiting: {for (final value in json['awaiting'] as List? ?? const []) ?ContractParty.fromApi(value)},
    signedAt: _instant(json['signedAt']),
    sealedAt: _instant(json['sealedAt']),
    refusedAt: _instant(json['refusedAt']),
    refusalReason: _optional(json['refusalReason']),
    expiredAt: _instant(json['expiredAt']),
    cancelledAt: _instant(json['cancelledAt']),
    supersededAt: _instant(json['supersededAt']),
    retentionUntil: _instant(json['retentionUntil']),
    integrityStatus: json['integrityStatus'] == null ? null : IntegrityStatus.fromApi(json['integrityStatus']),
    role: ContractParty.fromApi(json['role']),
    actions: {for (final value in json['actions'] as List? ?? const []) ?ContractDocumentAction.fromApi(value)},
  );

  final Map<String, dynamic> raw;
  final String id;
  final String contractId;
  final String bookingId;
  final String bookingReference;
  final ContractKind kind;
  final int sequence;
  final int version;
  final String number;
  final String title;
  final ContractStatus status;

  /// Fingerprint of the presented version: sent back when signing.
  final String sha256;

  /// Fingerprint of the sealed PDF, once archived.
  final String? signedSha256;
  final DateTime generatedAt;
  final String generationReason;
  final DateTime? signatureDeadline;
  final List<ContractSignature> signatures;
  final Set<ContractParty> awaiting;
  final DateTime? signedAt;
  final DateTime? sealedAt;
  final DateTime? refusedAt;
  final String? refusalReason;
  final DateTime? expiredAt;
  final DateTime? cancelledAt;
  final DateTime? supersededAt;
  final DateTime? retentionUntil;

  /// Null until a check ran.
  final IntegrityStatus? integrityStatus;

  /// The user's party; null for a staff view.
  final ContractParty? role;
  final Set<ContractDocumentAction> actions;

  bool can(ContractDocumentAction action) => actions.contains(action);

  bool signedBy(ContractParty party) => signatures.any((signature) => signature.party == party);
}

@immutable
class ContractSection {
  const ContractSection({required this.title, required this.body});

  factory ContractSection.fromJson(Map<String, dynamic> json) =>
      ContractSection(title: _string(json['title']), body: _string(json['body']));

  final String title;
  final String body;
}

/// One line of « avant / après » of an amendment.
@immutable
class AmendmentChange {
  const AmendmentChange({required this.label, required this.before, required this.after});

  factory AmendmentChange.fromJson(Map<String, dynamic> json) =>
      AmendmentChange(label: _string(json['label']), before: _string(json['before']), after: _string(json['after']));

  final String label;
  final String before;
  final String after;
}

@immutable
class ContractAmendment {
  const ContractAmendment({required this.kind, required this.changes, this.note});

  factory ContractAmendment.fromJson(Map<String, dynamic> json) => ContractAmendment(
    kind: _string(json['kind']),
    note: _optional(json['note']),
    changes: _maps(json['changes']).map(AmendmentChange.fromJson).toList(),
  );

  final String kind;
  final String? note;
  final List<AmendmentChange> changes;
}

/// A version of the same document, for the history.
@immutable
class ContractVersion {
  const ContractVersion({
    required this.id,
    required this.version,
    required this.status,
    required this.generatedAt,
    required this.generationReason,
  });

  factory ContractVersion.fromJson(Map<String, dynamic> json) => ContractVersion(
    id: _string(json['id']),
    version: _int(json['version']),
    status: ContractStatus.fromApi(json['status']),
    generatedAt: _instant(json['generatedAt']) ?? _epoch,
    generationReason: _string(json['generationReason']),
  );

  final String id;
  final int version;
  final ContractStatus status;
  final DateTime generatedAt;
  final String generationReason;
}

/// `signature` of a document: what signing requires.
@immutable
class SignatureRequirements {
  const SignatureRequirements({required this.otpRequired, required this.consentText});

  factory SignatureRequirements.fromJson(Map<String, dynamic> json) =>
      SignatureRequirements(otpRequired: json['otpRequired'] != false, consentText: _string(json['consentText']));

  /// `contracts.signatureOtpRequired`: false, no SMS code is asked.
  final bool otpRequired;

  /// The exact text shown beside the consent box and kept in the proof.
  final String consentText;
}

/// `GET /contracts/documents/:id`: the summary plus the exact text.
@immutable
class ContractDocument {
  const ContractDocument({
    required this.summary,
    required this.sections,
    required this.versions,
    this.amendment,
    this.signature,
  });

  factory ContractDocument.fromJson(Map<String, dynamic> json) => ContractDocument(
    summary: ContractDocumentSummary.fromJson(json),
    sections: _maps(json['sections']).map(ContractSection.fromJson).toList(),
    versions: _maps(json['versions']).map(ContractVersion.fromJson).toList(),
    amendment: json['amendment'] is Map<String, dynamic> ? ContractAmendment.fromJson(json['amendment']) : null,
    signature: json['signature'] is Map<String, dynamic> ? SignatureRequirements.fromJson(json['signature']) : null,
  );

  final ContractDocumentSummary summary;
  final List<ContractSection> sections;
  final List<ContractVersion> versions;
  final ContractAmendment? amendment;

  /// Null in a copy saved before the API sent it.
  final SignatureRequirements? signature;

  Map<String, dynamic> get raw => summary.raw;
}

/// `GET /bookings/:bookingId/contract`.
@immutable
class BookingContract {
  const BookingContract({
    required this.raw,
    required this.id,
    required this.number,
    required this.bookingId,
    required this.status,
    required this.fullySigned,
    required this.documents,
  });

  factory BookingContract.fromJson(Map<String, dynamic> json) => BookingContract(
    raw: json,
    id: _string(json['id']),
    number: _string(json['number']),
    bookingId: _string(json['bookingId']),
    status: ContractStatus.fromApi(json['status']),
    fullySigned: json['fullySigned'] == true,
    documents: _maps(json['documents']).map(ContractDocumentSummary.fromJson).toList(),
  );

  final Map<String, dynamic> raw;
  final String id;
  final String number;
  final String bookingId;
  final ContractStatus status;

  /// Contract and amendments signed by both parties: the departure may happen.
  final bool fullySigned;
  final List<ContractDocumentSummary> documents;
}

/// `POST /contracts/documents/:id/signature-code`.
typedef SignatureCodeTicket = SmsCodeTicket;

/// `GET /contracts/documents/:id/integrity`.
@immutable
class ContractIntegrity {
  const ContractIntegrity({
    required this.status,
    required this.checkedAt,
    required this.originalSha256,
    this.signedSha256,
  });

  factory ContractIntegrity.fromJson(Map<String, dynamic> json) {
    final signed = json['signed'];
    return ContractIntegrity(
      status: IntegrityStatus.fromApi(json['status']),
      checkedAt: _instant(json['checkedAt']) ?? _epoch,
      originalSha256: _string(_map(json['original'])['sha256']),
      signedSha256: signed is Map<String, dynamic> ? _optional(signed['sha256']) : null,
    );
  }

  final IntegrityStatus status;
  final DateTime checkedAt;
  final String originalSha256;
  final String? signedSha256;
}

@immutable
class ProofSignature {
  const ProofSignature({required this.party, required this.signerName, required this.signedAt, required this.method});

  factory ProofSignature.fromJson(Map<String, dynamic> json) => ProofSignature(
    party: ContractParty.fromApi(json['party']),
    signerName: _string(json['signerName']),
    signedAt: _instant(json['signedAt']) ?? _epoch,
    method: _string(json['authenticationMethod']),
  );

  final ContractParty? party;
  final String signerName;
  final DateTime signedAt;
  final String method;
}

@immutable
class ProofEvent {
  const ProofEvent({required this.type, required this.occurredAt, this.actor});

  factory ProofEvent.fromJson(Map<String, dynamic> json) => ProofEvent(
    type: _string(json['type']),
    actor: ContractParty.fromApi(json['actorRole']),
    occurredAt: _instant(json['occurredAt']) ?? _epoch,
  );

  final String type;
  final ContractParty? actor;
  final DateTime occurredAt;
}

/// `GET /contracts/documents/:id/proof`, simplified version of the parties.
@immutable
class ContractProof {
  const ContractProof({
    required this.renterName,
    required this.renterVerified,
    required this.ownerName,
    required this.ownerVerified,
    required this.integrity,
    required this.presentedSha256,
    required this.signatures,
    required this.events,
    this.signedSha256,
    this.generatedAt,
    this.sealedAt,
    this.retentionUntil,
  });

  factory ContractProof.fromJson(Map<String, dynamic> json) {
    final parties = _map(json['parties']);
    final renter = _map(parties['renter']);
    final owner = _map(parties['owner']);
    final integrity = _map(json['integrity']);
    final timestamps = _map(json['timestamps']);
    final retention = _instant(json['retentionUntil']);
    return ContractProof(
      renterName: _string(renter['fullName']),
      renterVerified: renter['identityVerified'] == true,
      ownerName: _string(owner['fullName']),
      ownerVerified: owner['identityVerified'] == true,
      integrity: IntegrityStatus.fromApi(integrity['status']),
      presentedSha256: _string(integrity['presentedSha256']),
      signedSha256: _optional(integrity['signedSha256']),
      signatures: _maps(json['signatures']).map(ProofSignature.fromJson).toList(),
      events: _maps(json['events']).map(ProofEvent.fromJson).toList(),
      generatedAt: _instant(timestamps['generatedAt']),
      sealedAt: _instant(timestamps['sealedAt']),
      // A calendar day (« 2036-10-20 »), not an instant.
      retentionUntil: retention == null ? null : DateTime(retention.year, retention.month, retention.day),
    );
  }

  final String renterName;
  final bool renterVerified;
  final String ownerName;
  final bool ownerVerified;
  final IntegrityStatus integrity;
  final String presentedSha256;
  final String? signedSha256;
  final List<ProofSignature> signatures;
  final List<ProofEvent> events;
  final DateTime? generatedAt;
  final DateTime? sealedAt;
  final DateTime? retentionUntil;
}

typedef ContractPdf = DownloadedFile;

/// A link that opens one document without an account.
@immutable
class ContractShare {
  const ContractShare({required this.id, required this.expiresAt, required this.openings, this.url});

  factory ContractShare.fromJson(Map<String, dynamic> json) => ContractShare(
        id: json['id'] as String,
        expiresAt: DateTime.parse(json['expiresAt'] as String),
        openings: (json['openings'] as num?)?.toInt() ?? 0,
        url: json['url'] as String?,
      );

  final String id;
  final DateTime expiresAt;
  final int openings;

  /// Null in the list: the API does not keep it.
  final String? url;
}
