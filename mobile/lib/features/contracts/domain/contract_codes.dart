import '../../vehicles/domain/vehicle_codes.dart';

/// `status` of a contract document (docs/api/MFC-07.md « Statuts »).
enum ContractStatus {
  toSign('TO_SIGN', 'À signer', StatusTone.warning),
  partiallySigned('PARTIALLY_SIGNED', 'Signé en partie', StatusTone.info),
  signed('SIGNED', 'Signé', StatusTone.success),
  archived('ARCHIVED', 'Signé et archivé', StatusTone.success),
  refused('REFUSED', 'Signature refusée', StatusTone.danger),
  expired('EXPIRED', 'Délai dépassé', StatusTone.danger),
  cancelled('CANCELLED', 'Annulé', StatusTone.neutral),
  superseded('SUPERSEDED', 'Version remplacée', StatusTone.neutral),

  /// A status added by the API after this version of the app.
  unknown('', 'Statut inconnu', StatusTone.neutral);

  const ContractStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  bool get isPending => this == toSign || this == partiallySigned;

  bool get isSigned => this == signed || this == archived;

  static ContractStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

/// `kind`: the contract (`sequence` 0) or one of its amendments.
enum ContractKind {
  contract('CONTRACT', 'Contrat'),
  amendment('AMENDMENT', 'Avenant'),
  unknown('', 'Document');

  const ContractKind(this.apiName, this.label);

  final String apiName;
  final String label;

  static ContractKind fromApi(Object? value) =>
      values.firstWhere((kind) => kind != unknown && kind.apiName == value, orElse: () => unknown);
}

/// The two signing parties. Staff roles (`SUPPORT`, `ADMIN`) never sign.
enum ContractParty {
  renter('RENTER', 'Locataire', 'le locataire', 'du locataire'),
  owner('OWNER', 'Propriétaire', 'le propriétaire', 'du propriétaire');

  const ContractParty(this.apiName, this.label, this.inSentence, this.ofParty);

  final String apiName;
  final String label;

  /// « le locataire », inside a sentence.
  final String inSentence;

  /// « du locataire ».
  final String ofParty;

  ContractParty get other => this == renter ? owner : renter;

  static ContractParty? fromApi(Object? value) {
    for (final party in values) {
      if (party.apiName == value) return party;
    }
    return null;
  }
}

/// `actions` a party may see. Staff actions are ignored by the app.
enum ContractDocumentAction {
  download('DOWNLOAD'),
  sign('SIGN'),
  refuse('REFUSE');

  const ContractDocumentAction(this.apiName);

  final String apiName;

  static ContractDocumentAction? fromApi(Object? value) {
    for (final action in values) {
      if (action.apiName == value) return action;
    }
    return null;
  }
}

/// Recomputed fingerprints (MFC-07G).
enum IntegrityStatus {
  valid('VALID', 'Document intègre', StatusTone.success),
  anomaly('ANOMALY', 'Anomalie d’intégrité', StatusTone.danger),
  unknown('', 'Intégrité non vérifiée', StatusTone.neutral);

  const IntegrityStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static IntegrityStatus fromApi(Object? value) =>
      values.firstWhere((status) => status != unknown && status.apiName == value, orElse: () => unknown);
}

/// `variant` of the PDF download.
enum PdfVariant {
  original('ORIGINAL'),
  signed('SIGNED');

  const PdfVariant(this.apiName);

  final String apiName;
}

const _generationReasons = {
  'BOOKING_CONFIRMED': 'Réservation confirmée',
  'BOOKING_CHANGED': 'Réservation modifiée',
  'ADMIN_REGENERATED': 'Régénéré par Wayicar',
  'ADMIN_AMENDMENT': 'Avenant ajouté par Wayicar',
  'REISSUED': 'Nouvelle invitation à signer',
};

String generationReasonLabel(String code) => _generationReasons[code] ?? humanizeCode(code);

const _amendmentKinds = {'MODIFICATION': 'Modification', 'EXTENSION': 'Prolongation', 'ADMIN': 'Avenant de Wayicar'};

String amendmentKindLabel(String code) => _amendmentKinds[code] ?? humanizeCode(code);

const _events = {
  'GENERATED': 'Généré',
  'VIEWED': 'Consulté',
  'DOWNLOADED': 'Téléchargé',
  'SIGNED': 'Signé',
  'FULLY_SIGNED': 'Signé par les deux parties',
  'ARCHIVED': 'Scellé et archivé',
  'REFUSED': 'Signature refusée',
  'EXPIRED': 'Délai de signature dépassé',
  'CANCELLED': 'Signature annulée',
  'SUPERSEDED': 'Remplacé par une nouvelle version',
};

/// An event of the proof file.
String contractEventLabel(String type) => _events[type] ?? humanizeCode(type);

/// `authenticationMethod` of a signature.
String authenticationMethodLabel(String code) => switch (code) {
  'SMS_OTP' => 'Code à usage unique reçu par SMS',
  'SESSION' => 'Session connectée',
  _ => humanizeCode(code),
};
