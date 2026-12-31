import 'package:flutter/foundation.dart';

import 'kyc_document.dart';
import 'kyc_status.dart';

/// What prevents the submission (`gaps` of GET /me/kyc).
@immutable
class KycGaps {
  const KycGaps({this.missing = const [], this.expired = const [], this.toReplace = const []});

  factory KycGaps.fromJson(Map<String, dynamic>? json) => KycGaps(
        missing: KycDocumentType.listFromApi(json?['missing']),
        expired: KycDocumentType.listFromApi(json?['expired']),
        toReplace: KycDocumentType.listFromApi(json?['toReplace']),
      );

  final List<KycDocumentType> missing;
  final List<KycDocumentType> expired;
  final List<KycDocumentType> toReplace;
}

@immutable
class KycRejection {
  const KycRejection({required this.code, required this.message});

  final String code;
  final String message;
}

@immutable
class KycAppeal {
  const KycAppeal({required this.allowed, required this.deadline});

  final bool allowed;
  final DateTime? deadline;
}

/// Where a required document stands, as shown in the checklist.
enum DocumentProgress {
  toAdd('À ajouter', needsAction: true),
  expired('Expiré, à renvoyer', needsAction: true),
  toReplace('À remplacer', needsAction: true),
  ready('Prêt à transmettre', needsAction: false),
  inReview('En examen', needsAction: false),
  accepted('Validé', needsAction: false);

  const DocumentProgress(this.label, {required this.needsAction});

  final String label;
  final bool needsAction;
}

/// The user's KYC file (GET /me/kyc).
@immutable
class KycFile {
  const KycFile({
    required this.status,
    required this.requiredDocuments,
    required this.documents,
    required this.gaps,
    required this.canSubmit,
    required this.rejection,
    required this.requestedDocuments,
    required this.userMessage,
    required this.appeal,
    required this.lockedUntil,
    required this.submittedAt,
    required this.verifiedAt,
    required this.expiresOn,
    this.raw = const {},
  });

  factory KycFile.fromJson(Map<String, dynamic> json) {
    final rejection = json['rejection'] as Map<String, dynamic>?;
    final appeal = json['appeal'] as Map<String, dynamic>?;
    return KycFile(
      status: KycStatus.fromApi(json['status'] as String?),
      requiredDocuments: KycDocumentType.listFromApi(json['requiredDocuments']),
      documents: ((json['documents'] as List?) ?? const [])
          .map((d) => KycDocument.fromJson(d as Map<String, dynamic>))
          .toList(),
      gaps: KycGaps.fromJson(json['gaps'] as Map<String, dynamic>?),
      canSubmit: json['canSubmit'] as bool? ?? false,
      rejection: rejection == null
          ? null
          : KycRejection(
              code: rejection['code'] as String? ?? '',
              message: rejection['message'] as String? ?? '',
            ),
      requestedDocuments: KycDocumentType.listFromApi(json['requestedDocuments']),
      userMessage: json['userMessage'] as String?,
      appeal: KycAppeal(
        allowed: appeal?['allowed'] as bool? ?? false,
        deadline: _timestamp(appeal?['deadline']),
      ),
      lockedUntil: _timestamp(json['lockedUntil']),
      submittedAt: _timestamp(json['submittedAt']),
      verifiedAt: _timestamp(json['verifiedAt']),
      expiresOn: parseApiDate(json['expiresOn'] as String?),
      raw: Map.unmodifiable(json),
    );
  }

  final KycStatus status;
  final List<KycDocumentType> requiredDocuments;
  final List<KycDocument> documents;
  final KycGaps gaps;
  final bool canSubmit;
  final KycRejection? rejection;
  final List<KycDocumentType> requestedDocuments;

  /// Message of the reviewer when complements are requested.
  final String? userMessage;
  final KycAppeal appeal;

  /// Uploads are disabled until then (too many selfie failures).
  final DateTime? lockedUntil;
  final DateTime? submittedAt;
  final DateTime? verifiedAt;
  final DateTime? expiresOn;

  /// The server payload, kept as is for the offline copy.
  final Map<String, dynamic> raw;

  Map<String, dynamic> toJson() => raw;

  KycDocument? documentOf(KycDocumentType type) {
    for (final document in documents.reversed) {
      if (document.type == type) return document;
    }
    return null;
  }

  DocumentProgress progressOf(KycDocumentType type) {
    if (gaps.expired.contains(type)) return DocumentProgress.expired;
    if (gaps.toReplace.contains(type)) return DocumentProgress.toReplace;
    final document = documentOf(type);
    if (gaps.missing.contains(type) || document == null) return DocumentProgress.toAdd;
    return switch (document.status) {
      KycDocumentStatus.draft => DocumentProgress.ready,
      KycDocumentStatus.inReview => DocumentProgress.inReview,
      KycDocumentStatus.accepted => DocumentProgress.accepted,
      KycDocumentStatus.rejected => DocumentProgress.toReplace,
    };
  }

  List<KycDocumentType> get documentsToProvide =>
      requiredDocuments.where((type) => progressOf(type).needsAction).toList();

  bool isLockedAt(DateTime now) => lockedUntil != null && lockedUntil!.isAfter(now);

  /// A verified user can add the document a new role needs; the account stays
  /// verified meanwhile.
  bool get canSupplement =>
      status == KycStatus.verified &&
      (canSubmit || gaps.missing.isNotEmpty || gaps.expired.isNotEmpty || gaps.toReplace.isNotEmpty);

  bool canUploadAt(DateTime now) => (status.acceptsDocuments || canSupplement) && !isLockedAt(now);
}

DateTime? _timestamp(Object? value) => value == null ? null : DateTime.tryParse(value.toString());
