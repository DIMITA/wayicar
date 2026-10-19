import 'package:flutter/foundation.dart';

import 'kyc_document.dart';

/// Photos (local file paths) and form values of one document not yet uploaded.
@immutable
class DocumentDraft {
  const DocumentDraft({this.images = const {}, this.fields = const {}});

  factory DocumentDraft.fromJson(Map<String, dynamic> json) => DocumentDraft(
        images: {
          for (final MapEntry(:key, :value) in ((json['images'] as Map?) ?? const {}).entries)
            if (DocumentSide.fromApi(key) case final side? when value is String) side: value,
        },
        fields: {
          for (final MapEntry(:key, :value) in ((json['fields'] as Map?) ?? const {}).entries)
            if (value is String) key.toString(): value,
        },
      );

  static const empty = DocumentDraft();

  final Map<DocumentSide, String> images;
  final Map<String, String> fields;

  bool get isEmpty => images.isEmpty && fields.isEmpty;

  Map<String, dynamic> toJson() => {
        'images': {for (final MapEntry(:key, :value) in images.entries) key.apiName: value},
        'fields': fields,
      };
}

/// The KYC journey in progress, saved in Hive so the user can resume it after
/// a crash or a long offline period.
@immutable
class KycDraft {
  const KycDraft._(this._documents);

  factory KycDraft.fromJson(Map<String, dynamic> json) => KycDraft._({
        for (final MapEntry(:key, :value) in json.entries)
          if (KycDocumentType.fromApi(key) case final type? when value is Map<String, dynamic>)
            type: DocumentDraft.fromJson(value),
      });

  static const empty = KycDraft._({});

  final Map<KycDocumentType, DocumentDraft> _documents;

  bool get isEmpty => _documents.values.every((document) => document.isEmpty);

  DocumentDraft of(KycDocumentType type) => _documents[type] ?? DocumentDraft.empty;

  List<String> get imagePaths => [for (final document in _documents.values) ...document.images.values];

  KycDraft withImage(KycDocumentType type, DocumentSide side, String path) =>
      _with(type, DocumentDraft(images: {...of(type).images, side: path}, fields: of(type).fields));

  KycDraft withoutImage(KycDocumentType type, DocumentSide side) => _with(
        type,
        DocumentDraft(images: {...of(type).images}..remove(side), fields: of(type).fields),
      );

  KycDraft withFields(KycDocumentType type, Map<String, String> fields) =>
      _with(type, DocumentDraft(images: of(type).images, fields: Map.unmodifiable(fields)));

  KycDraft without(KycDocumentType type) => KycDraft._({..._documents}..remove(type));

  KycDraft _with(KycDocumentType type, DocumentDraft document) =>
      KycDraft._({..._documents, type: document});

  Map<String, dynamic> toJson() => {
        for (final MapEntry(:key, :value) in _documents.entries)
          if (!value.isEmpty) key.apiName: value.toJson(),
      };
}
