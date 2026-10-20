Map<String, dynamic> kycDocumentJson({
  String type = 'IDENTITY',
  String? kind = 'NATIONAL_ID',
  String status = 'DRAFT',
  String? expiryDate = '2032-02-28',
  List<String> categories = const [],
  List<String> sides = const ['FRONT', 'BACK'],
}) =>
    {
      'id': 'doc-$type',
      'type': type,
      'kind': kind,
      'status': status,
      'documentNumberLast4': '7890',
      'issuingCountry': 'BJ',
      'nationality': 'BJ',
      'firstName': 'Awa',
      'lastName': 'Koné',
      'birthDate': '1990-04-12',
      'issueDate': '2022-03-01',
      'expiryDate': expiryDate,
      'issuingAuthority': null,
      'categories': categories,
      'restrictions': null,
      'sides': sides,
      'createdAt': '2026-10-19T10:00:00.000Z',
    };

Map<String, dynamic> kycFileJson({
  String status = 'NOT_STARTED',
  List<String> required = const ['IDENTITY', 'DRIVING_LICENCE', 'SELFIE'],
  List<Map<String, dynamic>> documents = const [],
  List<String> missing = const ['IDENTITY', 'DRIVING_LICENCE', 'SELFIE'],
  List<String> expired = const [],
  List<String> toReplace = const [],
  bool canSubmit = false,
  Map<String, dynamic>? rejection,
  List<String> requestedDocuments = const [],
  String? userMessage,
  bool appealAllowed = false,
  String? appealDeadline,
  String? lockedUntil,
  String? submittedAt,
  String? verifiedAt,
  String? expiresOn,
}) =>
    {
      'status': status,
      'requiredDocuments': required,
      'documents': documents,
      'gaps': {'missing': missing, 'expired': expired, 'toReplace': toReplace},
      'canSubmit': canSubmit,
      'rejection': rejection,
      'requestedDocuments': requestedDocuments,
      'userMessage': userMessage,
      'appeal': {'allowed': appealAllowed, 'deadline': appealDeadline},
      'lockedUntil': lockedUntil,
      'submittedAt': submittedAt,
      'verifiedAt': verifiedAt,
      'expiresOn': expiresOn,
    };

/// Every required document uploaded, ready to be sent.
Map<String, dynamic> readyKycFileJson() => kycFileJson(
      documents: [
        kycDocumentJson(),
        kycDocumentJson(type: 'DRIVING_LICENCE', kind: null, categories: ['B']),
        kycDocumentJson(type: 'SELFIE', kind: null, expiryDate: null, sides: ['FRONT']),
      ],
      missing: [],
      canSubmit: true,
    );

Map<String, dynamic> kycRequirementsJson({int reviewSlaHours = 24, List<String> categories = const ['B']}) => {
  'reviewSlaHours': reviewSlaHours,
  'acceptedLicenceCategories': categories,
  'requiredDocuments': {
    'driver': ['IDENTITY', 'DRIVING_LICENCE', 'SELFIE'],
    'owner': ['IDENTITY', 'SELFIE'],
  },
  'files': {
    'maxBytes': 8388608,
    'documentMimeTypes': ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    'selfieMimeTypes': ['image/jpeg', 'image/png', 'image/webp'],
  },
  'appeal': {'maxAppeals': 1, 'windowDays': 30},
};
