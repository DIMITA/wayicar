/// JSON as docs/api/MFC-07.md describes it. Instants are UTC; « now » in
/// the tests is 20 October 2026, 10:00 UTC.
library;

const sha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const signedSha = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

Map<String, dynamic> documentJson({
  String id = 'd1',
  String kind = 'CONTRACT',
  int sequence = 0,
  int version = 1,
  String number = 'CT-7K3M9QXA',
  String status = 'TO_SIGN',
  String role = 'RENTER',
  List<String> actions = const ['DOWNLOAD', 'SIGN', 'REFUSE'],
  List<Map<String, dynamic>> signatures = const [],
  List<String> awaiting = const ['RENTER', 'OWNER'],
  String? signatureDeadline = '2026-11-02T15:00:00.000Z',
  String? signedSha256,
  String? refusalReason,
  String? integrityStatus,
  String? retentionUntil,
  String title = 'Contrat de location de véhicule (modèle par défaut, à faire valider par un juriste)',
}) => {
  'id': id,
  'contractId': 'c1',
  'bookingId': 'b1',
  'bookingReference': 'WC-7K3M9QXA',
  'kind': kind,
  'sequence': sequence,
  'version': version,
  'number': number,
  'title': title,
  'status': status,
  'sha256': sha,
  'signedSha256': signedSha256,
  'sizeBytes': 4210,
  'generatedAt': '2026-10-19T08:00:00.000Z',
  'generationReason': 'BOOKING_CONFIRMED',
  'signatureDeadline': signatureDeadline,
  'signatures': signatures,
  'awaiting': awaiting,
  'signedAt': null,
  'sealedAt': null,
  'refusedAt': refusalReason == null ? null : '2026-10-19T12:00:00.000Z',
  'refusalReason': refusalReason,
  'expiredAt': null,
  'cancelledAt': null,
  'supersededAt': null,
  'retentionUntil': retentionUntil,
  'integrityStatus': integrityStatus,
  'role': role,
  'actions': actions,
};

Map<String, dynamic> signatureJson({String party = 'OWNER', String name = 'Koffi Mensah'}) => {
  'party': party,
  'signerName': name,
  'signedAt': '2026-10-19T09:30:00.000Z',
};

Map<String, dynamic> documentDetailJson({
  String id = 'd1',
  String status = 'TO_SIGN',
  List<String> actions = const ['DOWNLOAD', 'SIGN', 'REFUSE'],
  String kind = 'CONTRACT',
  String number = 'CT-7K3M9QXA',
  int version = 1,
  Map<String, dynamic>? amendment,
  List<Map<String, dynamic>> signatures = const [],
  List<String> awaiting = const ['RENTER', 'OWNER'],
  String? signedSha256,
  String? signatureDeadline = '2026-11-02T15:00:00.000Z',
  List<Map<String, dynamic>>? versions,
  bool otpRequired = true,
}) => {
  ...documentJson(
    id: id,
    status: status,
    actions: actions,
    kind: kind,
    number: number,
    version: version,
    signatures: signatures,
    awaiting: awaiting,
    signedSha256: signedSha256,
    signatureDeadline: signatureDeadline,
  ),
  'sections': [
    {'title': 'Les parties', 'body': 'Le propriétaire : Koffi Mensah\nLe locataire : Awa Koné'},
    {'title': 'Le véhicule', 'body': 'Toyota Corolla 2019'},
  ],
  'templateVersion': 1,
  'signature': {'otpRequired': otpRequired, 'consentText': apiConsentText},
  'amendment': amendment,
  'versions':
      versions ??
      [
        {
          'id': id,
          'version': version,
          'status': status,
          'generatedAt': '2026-10-19T08:00:00.000Z',
          'generationReason': 'BOOKING_CONFIRMED',
          'sha256': sha,
        },
      ],
};

Map<String, dynamic> amendmentJson() => {
  'kind': 'EXTENSION',
  'note': null,
  'previousDocumentId': 'd1',
  'changes': [
    {'field': 'period.end', 'label': 'Fin de location', 'before': '04/11/2026 à 09:00', 'after': '05/11/2026 à 09:00'},
  ],
};

Map<String, dynamic> bookingContractJson({
  String status = 'TO_SIGN',
  bool fullySigned = false,
  List<Map<String, dynamic>>? documents,
  Map<String, dynamic>? generationError,
}) => {
  'id': 'c1',
  'number': 'CT-7K3M9QXA',
  'bookingId': 'b1',
  'status': status,
  'fullySigned': fullySigned,
  'generationError': generationError,
  'role': 'RENTER',
  'documents': documents ?? [documentJson()],
  'createdAt': '2026-10-19T08:00:00.000Z',
};

Map<String, dynamic> integrityJson({String status = 'VALID', bool signed = false}) => {
  'status': status,
  'checkedAt': '2026-10-20T09:59:00.000Z',
  'original': {'sha256': sha, 'status': status},
  'signed': signed ? {'sha256': signedSha, 'status': status} : null,
};

Map<String, dynamic> proofJson() => {
  'level': 'SIMPLIFIED',
  'document': {
    'id': 'd1',
    'contractId': 'c1',
    'number': 'CT-7K3M9QXA',
    'kind': 'CONTRACT',
    'version': 1,
    'bookingId': 'b1',
    'bookingReference': 'WC-7K3M9QXA',
    'templateId': 't1',
    'templateVersion': 1,
    'generatedAt': '2026-10-19T08:00:00.000Z',
    'status': 'ARCHIVED',
  },
  'parties': {
    'renter': {'fullName': 'Awa Koné', 'identityVerified': true},
    'owner': {'fullName': 'Koffi Mensah', 'identityVerified': true},
  },
  'integrity': {
    'algorithm': 'SHA-256',
    'presentedSha256': sha,
    'signedSha256': signedSha,
    'status': 'VALID',
    'checkedAt': '2026-10-20T09:00:00.000Z',
  },
  'signatures': [
    {
      'party': 'RENTER',
      'signerName': 'Awa Koné',
      'signedAt': '2026-10-19T10:00:00.000Z',
      'level': 'SIMPLE',
      'authenticationMethod': 'SMS_OTP',
      'documentSha256': sha,
    },
  ],
  'timestamps': {
    'generatedAt': '2026-10-19T08:00:00.000Z',
    'signedAt': '2026-10-19T10:00:00.000Z',
    'sealedAt': '2026-10-19T10:00:01.000Z',
    'signatureDeadline': '2026-11-02T15:00:00.000Z',
  },
  'retentionUntil': '2036-10-19',
  'events': [
    {'type': 'GENERATED', 'actorRole': null, 'occurredAt': '2026-10-19T08:00:00.000Z'},
    {'type': 'SIGNED', 'actorRole': 'RENTER', 'occurredAt': '2026-10-19T10:00:00.000Z'},
  ],
};

/// `signature.consentText` of the API: shown as is, never rebuilt by the app.
const apiConsentText =
    'J’ai lu le document CT-7K3M9QXA (version 1, empreinte SHA-256 abc) et j’accepte de le signer électroniquement.';
