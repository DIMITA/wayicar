import 'package:flutter/foundation.dart';

import '../../../core/network/result.dart';
import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/data/json_api.dart';
import '../../../shared/models/status_tone.dart';

enum ServiceState {
  ok('À jour', StatusTone.success),
  soon('Bientôt', StatusTone.warning),
  overdue('En retard', StatusTone.danger);

  const ServiceState(this.label, this.tone);

  final String label;
  final StatusTone tone;

  static ServiceState fromApi(Object? value) => switch (value) {
        'SOON' => soon,
        'OVERDUE' => overdue,
        _ => ok,
      };
}

/// Regular service of a vehicle: oil change, tyres… (MFC-12I).
@immutable
class ServicePlan {
  const ServicePlan({required this.id, required this.label, required this.state, this.dueOn, this.dueKm});

  factory ServicePlan.fromJson(Json json) => ServicePlan(
        id: json['id'] as String,
        label: json['label'] as String,
        state: ServiceState.fromApi(json['state']),
        dueOn: dateOrNull(json['dueOn']),
        dueKm: intOrNull(json['dueKm']),
      );

  final String id;
  final String label;
  final ServiceState state;
  final DateTime? dueOn;
  final int? dueKm;

  /// « À faire le 3 nov. 2026 ou à 90 000 km »
  String get dueLabel => 'À faire ${[
        if (dueOn case final day?) 'le ${formatDay(day)}',
        if (dueKm case final km?) 'à ${formatThousands(km)} km',
      ].join(' ou ')}';
}

@immutable
class TrackerAccess {
  const TrackerAccess({required this.occurredAt, required this.purpose, required this.byStaff});

  factory TrackerAccess.fromJson(Json json) => TrackerAccess(
        occurredAt: DateTime.parse(json['occurredAt'] as String),
        purpose: json['purpose'] as String? ?? '',
        byStaff: json['staff'] as bool? ?? false,
      );

  final DateTime occurredAt;
  final String purpose;
  final bool byStaff;

  String get purposeLabel => switch (purpose) {
        'NOT_RENTED' => 'Véhicule hors location',
        'LATE_RETURN' => 'Retour en retard',
        'STAFF_INCIDENT' => 'Incident suivi par Wayicar',
        _ => 'Consultation',
      };
}

/// The tracker of a vehicle and every reading of its position (WF-38).
@immutable
class VehicleTracker {
  const VehicleTracker({required this.status, required this.accesses});

  factory VehicleTracker.fromJson(Json json) => VehicleTracker(
        status: json['status'] as String?,
        accesses: jsonList(json['accesses']).map(TrackerAccess.fromJson).toList(),
      );

  /// Null: none was asked for.
  final String? status;
  final List<TrackerAccess> accesses;

  bool get canRequest => status == null || status == 'REMOVED';
  bool get isActive => status == 'ACTIVE';

  String get statusLabel => switch (status) {
        'REQUESTED' => 'Pose demandée : l’équipe Wayicar vous contacte.',
        'INSTALLED' => 'Traceur posé, pas encore activé.',
        'ACTIVE' => 'Traceur actif.',
        'DISABLED' => 'Traceur posé mais inactif.',
        _ => 'Aucun traceur sur ce véhicule.',
      };
}

abstract interface class VehicleToolsRepository {
  Future<Result<List<ServicePlan>>> servicePlans(String vehicleId);

  Future<Result<void>> addServicePlan(
    String vehicleId, {
    required String label,
    required DateTime lastDoneOn,
    int? everyMonths,
    int? everyKm,
    int? lastDoneKm,
  });

  Future<Result<void>> serviceDone(String vehicleId, String planId, {required DateTime doneOn, int? mileageKm});

  Future<Result<void>> deleteServicePlan(String vehicleId, String planId);

  /// The id of the new draft.
  Future<Result<String>> duplicate(String vehicleId, String plateNumber);

  /// Null: no link yet.
  Future<Result<String?>> calendarLink(String vehicleId);

  /// A new link replaces the former one.
  Future<Result<String?>> createCalendarLink(String vehicleId);

  Future<Result<void>> deleteCalendarLink(String vehicleId);

  Future<Result<VehicleTracker>> tracker(String vehicleId);

  Future<Result<void>> requestTracker(String vehicleId);

  /// Readings of the position during a rental.
  Future<Result<List<TrackerAccess>>> bookingTrackerAccesses(String bookingId);
}
