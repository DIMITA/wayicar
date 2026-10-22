
import 'package:flutter/foundation.dart';

import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import 'inspection.dart';

/// `PUT …/readings`: only the fields set are sent.
@immutable
class ReadingsUpdate {
  const ReadingsUpdate({this.mileageKm, this.fuelLevel, this.accessories, this.notes});

  final int? mileageKm;
  final FuelLevel? fuelLevel;
  final List<String>? accessories;
  final String? notes;

  Map<String, Object> toJson() => {
        'mileageKm': ?mileageKm,
        'fuelLevel': ?fuelLevel?.apiName,
        'accessories': ?accessories,
        'notes': ?notes,
      };
}

/// A photo of a zone, taken on the phone, waiting to be sent. Survives a
/// restart: queued in Hive with its idempotency key (D-057).
@immutable
class PendingInspectionPhoto {
  const PendingInspectionPhoto({
    required this.path,
    required this.zone,
    required this.capturedAt,
    required this.idempotencyKey,
    this.position,
  });

  factory PendingInspectionPhoto.fromJson(Map<String, dynamic> json) => PendingInspectionPhoto(
        path: json['path'] as String,
        zone: InspectionZone.fromApi(json['zone']),
        capturedAt: DateTime.parse(json['capturedAt'] as String),
        idempotencyKey: json['idempotencyKey'] as String,
        position: CapturePosition.fromJson(json['position']),
      );

  final String path;
  final InspectionZone zone;
  final DateTime capturedAt;
  final String idempotencyKey;
  final CapturePosition? position;

  Map<String, dynamic> toJson() => {
        'path': path,
        'zone': zone.apiName,
        'capturedAt': capturedAt.toUtc().toIso8601String(),
        'idempotencyKey': idempotencyKey,
        'position': position?.toJson(),
      };
}

@immutable
class DamageDraft {
  const DamageDraft({
    required this.type,
    required this.severity,
    required this.zone,
    required this.description,
    required this.mediaIds,
    this.estimatedAmount,
  });

  final DamageType type;
  final DamageSeverity severity;
  final InspectionZone zone;
  final String description;
  final List<String> mediaIds;
  final int? estimatedAmount;

  Map<String, Object> toJson() => {
        'type': type.apiName,
        'severity': severity.apiName,
        'zone': zone.apiName,
        'description': description.trim(),
        'mediaIds': mediaIds,
        'estimatedAmount': ?estimatedAmount,
      };
}

/// States of the vehicle at departure and return (docs/api/MFC-08.md).
abstract interface class InspectionsRepository {
  Future<Result<InspectionOverview>> overview(String bookingId);

  /// Opens the inspection, or returns the one the other party opened.
  Future<Result<Inspection>> open(String bookingId, InspectionPhase phase);

  Future<Result<Inspection>> saveReadings(String bookingId, InspectionPhase phase, ReadingsUpdate update);

  Future<Result<InspectionMedia>> uploadPhoto(
    String bookingId,
    InspectionPhase phase,
    PendingInspectionPhoto photo,
    UploadFile file, {
    UploadProgress? onProgress,
  });

  Future<Result<void>> deleteMedia(String bookingId, InspectionPhase phase, String mediaId);

  Future<Result<InspectionDamage>> declareDamage(String bookingId, InspectionPhase phase, DamageDraft draft);

  Future<Result<void>> withdrawDamage(String bookingId, InspectionPhase phase, String damageId);

  /// Validates the [version] on screen.
  Future<Result<Inspection>> sign(String bookingId, InspectionPhase phase, {required int version, CapturePosition? position});

  Future<Result<Inspection>> refuse(String bookingId, InspectionPhase phase, String reason);

  Future<Result<InspectionReport>> report(String bookingId);

  Future<Result<InspectionReport>> acceptClaim(String bookingId);

  Future<Result<InspectionReport>> contestClaim(String bookingId, String reason);

  /// File of a proof, behind authentication.
  Future<Result<Uint8List>> mediaBytes(String url);
}
