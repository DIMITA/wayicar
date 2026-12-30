import 'package:flutter/foundation.dart';

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

int? _intOrNull(Object? value) => (value as num?)?.toInt();

double? _double(Object? value) => (value as num?)?.toDouble();

DateTime? _instant(Object? value) => value == null ? null : DateTime.tryParse(value.toString());

Map<String, dynamic> _map(Object? value) => value is Map<String, dynamic> ? value : const {};

List<Map<String, dynamic>> _maps(Object? value) =>
    value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];

List<String> _strings(Object? value) => value is List ? value.map((item) => item.toString()).toList() : const [];

/// Departure or return inspection (MFC-08A, MFC-08B).
enum InspectionPhase {
  checkIn('CHECK_IN', 'check-in', 'départ'),
  checkOut('CHECK_OUT', 'check-out', 'retour');

  const InspectionPhase(this.apiName, this.path, this.moment);

  final String apiName;

  /// URL segment of the API and of the app route.
  final String path;

  /// « départ » or « retour », for sentences.
  final String moment;

  static InspectionPhase fromPath(String? path) => path == checkOut.path ? checkOut : checkIn;

  static InspectionPhase fromApi(Object? value) => value == checkOut.apiName ? checkOut : checkIn;
}

enum InspectionParty {
  renter('RENTER'),
  owner('OWNER');

  const InspectionParty(this.apiName);

  final String apiName;

  static InspectionParty? fromApi(Object? value) {
    for (final party in values) {
      if (party.apiName == value) return party;
    }
    return null;
  }
}

/// Guided walk-around of the screen 17, in shooting order.
enum InspectionZone {
  front('FRONT', 'Avant'),
  rear('REAR', 'Arrière'),
  left('LEFT', 'Côté gauche'),
  right('RIGHT', 'Côté droit'),
  frontRight('FRONT_RIGHT', 'Avant droit'),
  rearLeft('REAR_LEFT', 'Arrière gauche'),
  interior('INTERIOR', 'Intérieur'),
  dashboard('DASHBOARD', 'Compteur'),
  trunk('TRUNK', 'Coffre'),
  wheels('WHEELS', 'Roues'),
  other('OTHER', 'Autre');

  const InspectionZone(this.apiName, this.label);

  final String apiName;
  final String label;

  static InspectionZone fromApi(Object? value) {
    for (final zone in values) {
      if (zone.apiName == value) return zone;
    }
    return other;
  }
}

/// Fuel or battery level, by quarter (screen 17: ¼, ½, ¾, Plein).
enum FuelLevel {
  empty('EMPTY', 'Vide', 0),
  quarter('QUARTER', '¼', 1),
  half('HALF', '½', 2),
  threeQuarters('THREE_QUARTERS', '¾', 3),
  full('FULL', 'Plein', 4);

  const FuelLevel(this.apiName, this.label, this.quarters);

  final String apiName;
  final String label;
  final int quarters;

  static FuelLevel? fromApi(Object? value) {
    for (final level in values) {
      if (level.apiName == value) return level;
    }
    return null;
  }
}

enum InspectionStatus {
  draft('DRAFT'),
  pendingSignatures('PENDING_SIGNATURES'),
  refused('REFUSED'),
  validated('VALIDATED'),
  disputed('DISPUTED'),
  archived('ARCHIVED');

  const InspectionStatus(this.apiName);

  final String apiName;

  bool get locked => this == validated || this == disputed || this == archived;

  static InspectionStatus fromApi(Object? value) {
    for (final status in values) {
      if (status.apiName == value) return status;
    }
    return draft;
  }
}

/// MFC-08E §4. Fuel, mileage and lateness come from the comparison.
enum DamageType {
  scratchDent('SCRATCH_DENT', 'Rayure ou choc'),
  glass('GLASS', 'Bris de glace'),
  interior('INTERIOR', 'Intérieur abîmé'),
  tyresWheels('TYRES_WHEELS', 'Pneus ou jantes'),
  missingAccessory('MISSING_ACCESSORY', 'Accessoire manquant'),
  cleaning('CLEANING', 'Nettoyage insuffisant'),
  other('OTHER', 'Autre');

  const DamageType(this.apiName, this.label);

  final String apiName;
  final String label;

  static DamageType fromApi(Object? value) {
    for (final type in values) {
      if (type.apiName == value) return type;
    }
    return other;
  }
}

enum DamageSeverity {
  minor('MINOR', 'Mineur'),
  major('MAJOR', 'Majeur'),
  critical('CRITICAL', 'Critique');

  const DamageSeverity(this.apiName, this.label);

  final String apiName;
  final String label;

  static DamageSeverity fromApi(Object? value) {
    for (final severity in values) {
      if (severity.apiName == value) return severity;
    }
    return minor;
  }
}

@immutable
class InspectionMedia {
  const InspectionMedia({
    required this.id,
    required this.zone,
    required this.isPhoto,
    required this.url,
    required this.mine,
    this.receivedAt,
    this.uploadedBy,
  });

  factory InspectionMedia.fromJson(Map<String, dynamic> json) => InspectionMedia(
        id: json['id'].toString(),
        zone: InspectionZone.fromApi(json['zone']),
        isPhoto: json['kind'] != 'VIDEO',
        url: json['url']?.toString() ?? '',
        mine: json['mine'] == true,
        receivedAt: _instant(json['receivedAt']),
        uploadedBy: InspectionParty.fromApi(json['uploadedBy']),
      );

  final String id;
  final InspectionZone zone;
  final bool isPhoto;

  /// API path of the file (authenticated).
  final String url;
  final bool mine;
  final DateTime? receivedAt;
  final InspectionParty? uploadedBy;
}

@immutable
class InspectionDamage {
  const InspectionDamage({
    required this.id,
    required this.type,
    required this.severity,
    required this.zone,
    required this.description,
    required this.mediaIds,
    required this.mine,
    this.declaredBy,
    this.estimatedAmount,
    this.createdAt,
  });

  factory InspectionDamage.fromJson(Map<String, dynamic> json) => InspectionDamage(
        id: json['id'].toString(),
        type: DamageType.fromApi(json['type']),
        severity: DamageSeverity.fromApi(json['severity']),
        zone: InspectionZone.fromApi(json['zone']),
        description: json['description']?.toString() ?? '',
        mediaIds: _strings(json['mediaIds']),
        mine: json['mine'] == true,
        declaredBy: InspectionParty.fromApi(json['declaredBy']),
        estimatedAmount: _intOrNull(json['estimatedAmount']),
        createdAt: _instant(json['createdAt']),
      );

  final String id;
  final DamageType type;
  final DamageSeverity severity;
  final InspectionZone zone;
  final String description;
  final List<String> mediaIds;
  final bool mine;
  final InspectionParty? declaredBy;
  final int? estimatedAmount;
  final DateTime? createdAt;
}

@immutable
class InspectionRefusal {
  const InspectionRefusal({required this.party, required this.reason});

  final InspectionParty? party;
  final String reason;
}

/// `GET /bookings/:id/inspections/:phase`.
@immutable
class Inspection {
  const Inspection({
    required this.id,
    required this.phase,
    required this.status,
    required this.version,
    required this.accessories,
    required this.signedBy,
    required this.missing,
    required this.media,
    required this.damages,
    required this.canEdit,
    required this.canSign,
    required this.signedByMe,
    this.mileageKm,
    this.fuelLevel,
    this.refusal,
    this.firstSignedAt,
    this.validatedAt,
    this.notes = const {},
  });

  factory Inspection.fromJson(Map<String, dynamic> json) {
    final refusal = _map(json['refusal']);
    return Inspection(
      id: json['id'].toString(),
      phase: InspectionPhase.fromApi(json['phase']),
      status: InspectionStatus.fromApi(json['status']),
      version: _int(json['version']),
      mileageKm: _intOrNull(json['mileageKm']),
      fuelLevel: FuelLevel.fromApi(json['fuelLevel']),
      accessories: _strings(json['accessories']),
      signedBy: _maps(json['signatures']).map((item) => InspectionParty.fromApi(item['party'])).whereType<InspectionParty>().toSet(),
      refusal: refusal.isEmpty
          ? null
          : InspectionRefusal(party: InspectionParty.fromApi(refusal['party']), reason: refusal['reason']?.toString() ?? ''),
      missing: _strings(json['missing']),
      media: _maps(json['media']).map(InspectionMedia.fromJson).toList(),
      damages: _maps(json['damages']).map(InspectionDamage.fromJson).toList(),
      canEdit: json['canEdit'] == true,
      canSign: json['canSign'] == true,
      signedByMe: json['signedByMe'] == true,
      firstSignedAt: _instant(json['firstSignedAt']),
      validatedAt: _instant(json['validatedAt']),
      notes: {
        for (final MapEntry(:key, :value) in _map(json['notes']).entries) ?InspectionParty.fromApi(key): value.toString(),
      },
    );
  }

  final String id;
  final InspectionPhase phase;
  final InspectionStatus status;

  /// Sent back when signing: one signs what one has seen.
  final int version;
  final int? mileageKm;
  final FuelLevel? fuelLevel;
  final List<String> accessories;
  final Set<InspectionParty> signedBy;
  final InspectionRefusal? refusal;

  /// `PHOTO_<ZONE>`, `MILEAGE`, `FUEL_LEVEL`.
  final List<String> missing;
  final List<InspectionMedia> media;
  final List<InspectionDamage> damages;
  final bool canEdit;
  final bool canSign;
  final bool signedByMe;
  final DateTime? firstSignedAt;
  final DateTime? validatedAt;

  /// Comment of each party.
  final Map<InspectionParty, String> notes;

  /// Latest photo of each zone, for the guided grid.
  Map<InspectionZone, InspectionMedia> get photosByZone => {
        for (final item in media)
          if (item.isPhoto) item.zone: item,
      };

  InspectionMedia? mediaById(String id) {
    for (final item in media) {
      if (item.id == id) return item;
    }
    return null;
  }
}

/// One row of the departure / return comparison (screens 18 and 26).
@immutable
class ComparisonItem {
  const ComparisonItem({
    required this.element,
    required this.delta,
    required this.significant,
    this.checkIn,
    this.checkOut,
    this.missing = const [],
  });

  factory ComparisonItem.fromJson(Map<String, dynamic> json) => ComparisonItem(
        element: json['element']?.toString() ?? '',
        checkIn: json['checkIn'],
        checkOut: json['checkOut'],
        delta: _int(json['delta']),
        significant: json['significant'] == true,
        missing: _strings(json['missing']),
      );

  static const mileage = 'MILEAGE';
  static const fuel = 'FUEL';
  static const photos = 'PHOTOS';
  static const accessories = 'ACCESSORIES';
  static const damages = 'DAMAGES';
  static const returnTime = 'RETURN_TIME';

  final String element;
  final Object? checkIn;
  final Object? checkOut;
  final int delta;
  final bool significant;
  final List<String> missing;
}

/// A fee of the return: `EXTRA_MILEAGE`, `FUEL`, `LATE_RETURN` or `DAMAGE`.
@immutable
class ClaimLine {
  const ClaimLine({
    required this.kind,
    required this.amount,
    this.quantity = 0,
    this.unitAmount = 0,
    this.drivenKm,
    this.lateMinutes,
    this.damageId,
  });

  factory ClaimLine.fromJson(Map<String, dynamic> json) => ClaimLine(
        kind: json['kind']?.toString() ?? '',
        amount: _int(json['amount']),
        quantity: _int(json['quantity']),
        unitAmount: _int(json['unitAmount']),
        drivenKm: _intOrNull(json['drivenKm']),
        lateMinutes: _intOrNull(json['lateMinutes']),
        damageId: json['damageId'] as String?,
      );

  static const extraMileage = 'EXTRA_MILEAGE';
  static const fuel = 'FUEL';
  static const lateReturn = 'LATE_RETURN';
  static const damage = 'DAMAGE';

  final String kind;
  final int amount;
  final int quantity;
  final int unitAmount;
  final int? drivenKm;
  final int? lateMinutes;
  final String? damageId;
}

enum ClaimStatus {
  pendingResponse('PENDING_RESPONSE'),
  accepted('ACCEPTED'),
  contested('CONTESTED'),
  expired('EXPIRED');

  const ClaimStatus(this.apiName);

  final String apiName;

  static ClaimStatus fromApi(Object? value) {
    for (final status in values) {
      if (status.apiName == value) return status;
    }
    return pendingResponse;
  }
}

@immutable
class ReturnClaim {
  const ReturnClaim({required this.status, required this.canRespond, this.deadline, this.contestReason});

  final ClaimStatus status;
  final bool canRespond;
  final DateTime? deadline;
  final String? contestReason;
}

/// `GET /bookings/:id/inspections/report`.
@immutable
class InspectionReport {
  const InspectionReport({
    required this.discrepancy,
    required this.items,
    required this.lines,
    required this.totalAmount,
    required this.depositAmount,
    required this.retainedAmount,
    required this.refundedAmount,
    required this.outstandingAmount,
    this.claim,
  });

  factory InspectionReport.fromJson(Map<String, dynamic> json) {
    final claim = _map(json['claim']);
    return InspectionReport(
      discrepancy: json['status'] == 'DISCREPANCY_DETECTED',
      items: _maps(json['items']).map(ComparisonItem.fromJson).toList(),
      lines: _maps(json['lines']).map(ClaimLine.fromJson).toList(),
      totalAmount: _int(json['totalAmount']),
      depositAmount: _int(json['depositAmount']),
      retainedAmount: _int(json['retainedAmount']),
      refundedAmount: _int(json['refundedAmount']),
      outstandingAmount: _int(json['outstandingAmount']),
      claim: claim.isEmpty
          ? null
          : ReturnClaim(
              status: ClaimStatus.fromApi(claim['status']),
              canRespond: claim['canRespond'] == true,
              deadline: _instant(claim['deadline']),
              contestReason: claim['contestReason'] as String?,
            ),
    );
  }

  final bool discrepancy;
  final List<ComparisonItem> items;
  final List<ClaimLine> lines;
  final int totalAmount;
  final int depositAmount;
  final int retainedAmount;
  final int refundedAmount;
  final int outstandingAmount;

  /// Null when the return carries no fee.
  final ReturnClaim? claim;

  ComparisonItem? item(String element) {
    for (final item in items) {
      if (item.element == element) return item;
    }
    return null;
  }
}

/// `GET /bookings/:id/inspections`.
@immutable
class InspectionOverview {
  const InspectionOverview({
    required this.requiredZones,
    required this.accessoryCatalog,
    this.checkIn,
    this.checkOut,
    this.report,
  });

  factory InspectionOverview.fromJson(Map<String, dynamic> json) => InspectionOverview(
        checkIn: json['checkIn'] is Map<String, dynamic> ? Inspection.fromJson(json['checkIn'] as Map<String, dynamic>) : null,
        checkOut: json['checkOut'] is Map<String, dynamic> ? Inspection.fromJson(json['checkOut'] as Map<String, dynamic>) : null,
        report: json['report'] is Map<String, dynamic> ? InspectionReport.fromJson(json['report'] as Map<String, dynamic>) : null,
        requiredZones: _strings(json['requiredZones']).map(InspectionZone.fromApi).toList(),
        accessoryCatalog: _strings(json['accessoryCatalog']),
      );

  final Inspection? checkIn;
  final Inspection? checkOut;
  final InspectionReport? report;
  final List<InspectionZone> requiredZones;
  final List<String> accessoryCatalog;

  Inspection? of(InspectionPhase phase) => phase == InspectionPhase.checkIn ? checkIn : checkOut;
}

/// Location of the phone when a photo or a signature is taken, if known.
@immutable
class CapturePosition {
  const CapturePosition({required this.latitude, required this.longitude, this.accuracyM});

  final double latitude;
  final double longitude;
  final int? accuracyM;

  static CapturePosition? fromJson(Object? value) {
    final json = _map(value);
    final latitude = _double(json['latitude']);
    final longitude = _double(json['longitude']);
    if (latitude == null || longitude == null) return null;
    return CapturePosition(latitude: latitude, longitude: longitude, accuracyM: _intOrNull(json['accuracyM']));
  }

  Map<String, Object> toJson() => {'latitude': latitude, 'longitude': longitude, 'accuracyM': ?accuracyM};
}
