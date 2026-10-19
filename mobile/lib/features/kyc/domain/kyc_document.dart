import 'package:flutter/foundation.dart';

enum KycDocumentType {
  identity('IDENTITY', 'Pièce d’identité'),
  drivingLicence('DRIVING_LICENCE', 'Permis de conduire'),
  selfie('SELFIE', 'Selfie');

  const KycDocumentType(this.apiName, this.label);

  final String apiName;
  final String label;

  static KycDocumentType? fromApi(Object? value) {
    for (final type in values) {
      if (type.apiName == value) return type;
    }
    return null;
  }

  static List<KycDocumentType> listFromApi(Object? values) =>
      ((values as List?) ?? const []).map(fromApi).whereType<KycDocumentType>().toList();
}

enum IdentityDocumentKind {
  nationalId('NATIONAL_ID', 'Carte nationale d’identité', needsBack: true),
  passport('PASSPORT', 'Passeport', needsBack: false),
  residencePermit('RESIDENCE_PERMIT', 'Titre de séjour', needsBack: true);

  const IdentityDocumentKind(this.apiName, this.label, {required this.needsBack});

  final String apiName;
  final String label;
  final bool needsBack;

  static IdentityDocumentKind? fromApi(Object? value) {
    for (final kind in values) {
      if (kind.apiName == value) return kind;
    }
    return null;
  }
}

enum DocumentSide {
  front('FRONT', 'Recto'),
  back('BACK', 'Verso');

  const DocumentSide(this.apiName, this.label);

  final String apiName;
  final String label;

  static DocumentSide? fromApi(Object? value) {
    for (final side in values) {
      if (side.apiName == value) return side;
    }
    return null;
  }
}

enum KycDocumentStatus {
  draft('DRAFT'),
  inReview('IN_REVIEW'),
  accepted('ACCEPTED'),
  rejected('REJECTED');

  const KycDocumentStatus(this.apiName);

  final String apiName;

  static KycDocumentStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => draft);
}

/// A document of GET /me/kyc. The full number never leaves the server.
@immutable
class KycDocument {
  const KycDocument({
    required this.id,
    required this.type,
    required this.kind,
    required this.status,
    required this.documentNumberLast4,
    required this.expiryDate,
    required this.categories,
    required this.sides,
    required this.createdAt,
    this.raw = const {},
  });

  factory KycDocument.fromJson(Map<String, dynamic> json) => KycDocument(
        id: json['id'] as String,
        type: KycDocumentType.fromApi(json['type']) ?? KycDocumentType.identity,
        kind: IdentityDocumentKind.fromApi(json['kind']),
        status: KycDocumentStatus.fromApi(json['status']),
        documentNumberLast4: json['documentNumberLast4'] as String?,
        expiryDate: parseApiDate(json['expiryDate'] as String?),
        categories: ((json['categories'] as List?) ?? const []).map((c) => c.toString()).toList(),
        sides: ((json['sides'] as List?) ?? const [])
            .map(DocumentSide.fromApi)
            .whereType<DocumentSide>()
            .toList(),
        createdAt: DateTime.tryParse(json['createdAt']?.toString() ?? ''),
        raw: Map.unmodifiable(json),
      );

  final String id;
  final KycDocumentType type;
  final IdentityDocumentKind? kind;
  final KycDocumentStatus status;
  final String? documentNumberLast4;
  final DateTime? expiryDate;
  final List<String> categories;
  final List<DocumentSide> sides;
  final DateTime? createdAt;

  /// The server payload, kept as is for the offline copy.
  final Map<String, dynamic> raw;

  Map<String, dynamic> toJson() => raw;
}

/// Parses `AAAA-MM-JJ` as a local calendar date.
DateTime? parseApiDate(String? value) {
  if (value == null) return null;
  final parsed = DateTime.tryParse(value);
  return parsed == null ? null : DateTime(parsed.year, parsed.month, parsed.day);
}

/// Photos the API expects for [type]. Without a known identity [kind], both
/// sides are asked: the passport is the only single-sided document.
List<DocumentSide> sidesFor(KycDocumentType type, {IdentityDocumentKind? kind}) => switch (type) {
      KycDocumentType.selfie => const [DocumentSide.front],
      KycDocumentType.identity when kind?.needsBack == false => const [DocumentSide.front],
      _ => DocumentSide.values,
    };
