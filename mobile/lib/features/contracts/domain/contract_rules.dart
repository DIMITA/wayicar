import 'package:flutter/foundation.dart';

import '../../bookings/domain/booking_codes.dart';
import 'contract_codes.dart';
import 'contract_models.dart';

// Presentation rules of MFC-07. The API stays the judge of what is allowed
// (`actions`); these only phrase what it sends.

/// The consent the API keeps with each signature (MFC-07G §4). It must stay
/// word for word the text of `consentText` in the API.
String consentText(ContractDocumentSummary document) =>
    'J’ai lu le document ${document.number} (version ${document.version}, '
    'empreinte SHA-256 ${document.sha256}) et j’accepte de le signer électroniquement.';

/// « Contrat CT-7K3M9QXA · version 1 ».
String documentLabel(ContractDocumentSummary document) =>
    '${document.kind.label} ${document.number} · version ${document.version}';

/// What a refusal or an expiry leads to (D-041, « implémenté en attendant »).
const refusalConsequences =
    'La réservation reste confirmée mais le départ devient impossible : le support Wayicar reprend le dossier '
    'pour proposer une nouvelle version à signer ou annuler la réservation.';

/// Where the signatures of [document] stand, from the user's point of view.
String signatureStateLabel(ContractDocumentSummary document) {
  final role = document.role;
  return switch (document.status) {
    ContractStatus.toSign || ContractStatus.partiallySigned => switch (role) {
      final party? when document.awaiting.contains(party) => 'Votre signature est attendue.',
      final party? when document.awaiting.contains(party.other) =>
        'Vous avez signé. En attente de la signature ${party.other.ofParty}.',
      _ => 'En attente des signatures.',
    },
    ContractStatus.signed => 'Signé par les deux parties.',
    ContractStatus.archived => 'Signé par les deux parties et archivé.',
    ContractStatus.refused => 'La signature a été refusée. $refusalConsequences',
    ContractStatus.expired => 'Le délai de signature est dépassé. $refusalConsequences',
    ContractStatus.cancelled => 'Le processus de signature a été annulé.',
    ContractStatus.superseded => 'Cette version a été remplacée : elle ne se signe plus.',
    ContractStatus.unknown => 'Statut à vérifier auprès du support.',
  };
}

/// The deadline to count down, while a signature is awaited.
DateTime? signatureDeadlineOf(ContractDocumentSummary document) =>
    document.status.isPending ? document.signatureDeadline : null;

/// The first document the user still has to sign: the contract, then the
/// amendments, as the API orders them.
ContractDocumentSummary? documentToSign(BookingContract contract) {
  for (final document in contract.documents) {
    if (document.can(ContractDocumentAction.sign)) return document;
  }
  return null;
}

/// The document that keeps the departure blocked: to sign, or the first one
/// not signed by both parties.
ContractDocumentSummary? documentToFollow(BookingContract contract) {
  final toSign = documentToSign(contract);
  if (toSign != null) return toSign;
  for (final document in contract.documents) {
    if (!document.status.isSigned) return document;
  }
  return null;
}

/// The contract is generated once the payment is verified (D-002).
bool hasContract(BookingStatus status) => const {
  BookingStatus.confirmed,
  BookingStatus.inProgress,
  BookingStatus.completed,
  BookingStatus.disputed,
}.contains(status);

/// What a failed signature asks the user to do (MFC-07B, SIG-001 to SIG-006).
enum SignatureIssue {
  /// Type the code again.
  wrongCode,

  /// Ask for a new code.
  newCodeNeeded,

  /// Wait before asking for another code.
  tooManyCodes,

  /// Tick the consent box.
  consent,

  /// Re-read the document: its text changed.
  documentChanged,

  /// Open the active version (`details.activeDocumentId`).
  obsoleteVersion,

  /// Signed, refused, cancelled or expired meanwhile: reload.
  closed,

  /// Finish the identity verification.
  identity,

  /// Verify a phone number first.
  phoneMissing,
  other;

  static SignatureIssue fromCode(String code) => switch (code) {
    'OTP_INVALID' || 'CONTRACT_SIGNATURE_CODE_REQUIRED' => wrongCode,
    'OTP_EXPIRED' || 'OTP_TOO_MANY_ATTEMPTS' => newCodeNeeded,
    'OTP_RATE_LIMITED' => tooManyCodes,
    'CONTRACT_CONSENT_REQUIRED' => consent,
    'CONTRACT_DOCUMENT_MISMATCH' => documentChanged,
    'CONTRACT_VERSION_OBSOLETE' => obsoleteVersion,
    'CONTRACT_SIGNATURE_EXPIRED' || 'CONTRACT_ALREADY_SIGNED' || 'CONTRACT_NOT_SIGNABLE' => closed,
    'KYC_REQUIRED' => identity,
    'CONTRACT_SIGNATURE_PHONE_MISSING' => phoneMissing,
    _ => other,
  };
}

/// Status filters of « Mes contrats ».
enum ContractStatusGroup {
  all('Tous', []),
  toSign('À signer', [ContractStatus.toSign, ContractStatus.partiallySigned]),
  signed('Signés', [ContractStatus.signed, ContractStatus.archived]),
  closed('Refusés ou expirés', [ContractStatus.refused, ContractStatus.expired, ContractStatus.cancelled]);

  const ContractStatusGroup(this.label, this.statuses);

  final String label;
  final List<ContractStatus> statuses;

  /// `status` of `GET /me/contracts`, or null for every status.
  String? get apiStatuses => statuses.isEmpty ? null : statuses.map((status) => status.apiName).join(',');
}

@immutable
class ContractListFilter {
  const ContractListFilter({this.kind, this.group = ContractStatusGroup.all});

  /// Null: contracts and amendments.
  final ContractKind? kind;
  final ContractStatusGroup group;

  /// Key of the offline copy of this filter.
  String get key => '${kind?.apiName ?? 'ALL'}:${group.name}';

  ContractListFilter copyWith({ContractKind? Function()? kind, ContractStatusGroup? group}) =>
      ContractListFilter(kind: kind == null ? this.kind : kind(), group: group ?? this.group);

  @override
  bool operator ==(Object other) => other is ContractListFilter && other.kind == kind && other.group == group;

  @override
  int get hashCode => Object.hash(kind, group);
}

/// The API's file name reduced to a plain name: never a path.
String safePdfFilename(String filename, {required String fallback}) {
  final base = filename.split(RegExp(r'[/\\]')).last.replaceAll(RegExp(r'[^A-Za-z0-9._-]'), '');
  final usable = base.replaceAll('.', '').isNotEmpty;
  final name = usable ? base : fallback;
  return name.toLowerCase().endsWith('.pdf') ? name : '$name.pdf';
}
