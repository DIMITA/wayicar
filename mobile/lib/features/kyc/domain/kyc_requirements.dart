import 'package:flutter/foundation.dart';

import 'kyc_document.dart';

const _mimeLabels = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'application/pdf': 'PDF',
  'image/heic': 'HEIC',
};

const _pdf = 'application/pdf';

/// `GET /kyc/requirements`: what the verification asks, read from the
/// settings (MFC-16) rather than written in the app.
@immutable
class KycRequirements {
  const KycRequirements({
    required this.reviewSlaHours,
    required this.acceptedLicenceCategories,
    required this.driverDocuments,
    required this.ownerDocuments,
    required this.maxBytes,
    required this.documentMimeTypes,
    required this.selfieMimeTypes,
    required this.appealMaxCount,
    required this.appealWindowDays,
  });

  factory KycRequirements.fromJson(Map<String, dynamic> json) {
    final documents = _map(json['requiredDocuments']);
    final files = _map(json['files']);
    final appeal = _map(json['appeal']);
    return KycRequirements(
      reviewSlaHours: _int(json['reviewSlaHours'], defaults.reviewSlaHours),
      acceptedLicenceCategories: _strings(json['acceptedLicenceCategories']).toSet(),
      driverDocuments: KycDocumentType.listFromApi(documents['driver']),
      ownerDocuments: KycDocumentType.listFromApi(documents['owner']),
      maxBytes: _int(files['maxBytes'], defaults.maxBytes),
      documentMimeTypes: _strings(files['documentMimeTypes']),
      selfieMimeTypes: _strings(files['selfieMimeTypes']),
      appealMaxCount: _int(appeal['maxAppeals'], defaults.appealMaxCount),
      appealWindowDays: _int(appeal['windowDays'], defaults.appealWindowDays),
    );
  }

  /// Server defaults, used until the requirements are first read.
  static const defaults = KycRequirements(
    reviewSlaHours: 24,
    acceptedLicenceCategories: {'B'},
    driverDocuments: [KycDocumentType.identity, KycDocumentType.drivingLicence, KycDocumentType.selfie],
    ownerDocuments: [KycDocumentType.identity, KycDocumentType.selfie],
    maxBytes: 8388608,
    documentMimeTypes: ['image/jpeg', 'image/png', 'image/webp', _pdf],
    selfieMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    appealMaxCount: 1,
    appealWindowDays: 30,
  );

  /// `kyc.reviewSlaHours`, announced once the file is sent.
  final int reviewSlaHours;

  /// The licence must carry at least one of them.
  final Set<String> acceptedLicenceCategories;
  final List<KycDocumentType> driverDocuments;
  final List<KycDocumentType> ownerDocuments;
  final int maxBytes;
  final List<String> documentMimeTypes;

  /// Never a PDF.
  final List<String> selfieMimeTypes;
  final int appealMaxCount;
  final int appealWindowDays;

  List<String> mimeTypesFor(KycDocumentType type) =>
      type == KycDocumentType.selfie ? selfieMimeTypes : documentMimeTypes;

  bool acceptsPdf(KycDocumentType type) => mimeTypesFor(type).contains(_pdf);

  /// « JPEG, PNG, WebP ou PDF, 8 Mo maximum ».
  String formatsLabel(KycDocumentType type) {
    final names = [for (final mime in mimeTypesFor(type)) _mimeLabels[mime] ?? mime];
    final list = names.length < 2
        ? names.join()
        : '${names.sublist(0, names.length - 1).join(', ')} ou ${names.last}';
    return '$list, ${(maxBytes / (1024 * 1024)).round()} Mo maximum';
  }

  Map<String, dynamic> toJson() => {
    'reviewSlaHours': reviewSlaHours,
    'acceptedLicenceCategories': acceptedLicenceCategories.toList(),
    'requiredDocuments': {
      'driver': [for (final type in driverDocuments) type.apiName],
      'owner': [for (final type in ownerDocuments) type.apiName],
    },
    'files': {'maxBytes': maxBytes, 'documentMimeTypes': documentMimeTypes, 'selfieMimeTypes': selfieMimeTypes},
    'appeal': {'maxAppeals': appealMaxCount, 'windowDays': appealWindowDays},
  };
}

Map<String, dynamic> _map(Object? value) => value is Map<String, dynamic> ? value : const {};

List<String> _strings(Object? value) => value is List ? value.map((item) => item.toString()).toList() : const [];

int _int(Object? value, int fallback) => value is num ? value.toInt() : fallback;
