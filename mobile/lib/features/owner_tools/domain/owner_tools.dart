import 'package:flutter/foundation.dart';

import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/data/json_api.dart';
import '../../vehicles/domain/vehicle_codes.dart';

/// Rolling periods of the statistics (MFC-12G), today included.
enum StatisticsPeriod {
  week('7 jours', 7),
  month('30 jours', 30),
  quarter('90 jours', 90),
  year('12 mois', 365);

  const StatisticsPeriod(this.label, this.days);

  final String label;
  final int days;

  DateTime startFrom(DateTime today) => DateTime(today.year, today.month, today.day - days + 1);
}

@immutable
class VehicleFigures {
  const VehicleFigures({
    required this.vehicleId,
    required this.label,
    required this.net,
    required this.rentals,
    required this.occupancyPercent,
  });

  factory VehicleFigures.fromJson(Json json) => VehicleFigures(
        vehicleId: json['vehicleId'] as String,
        label: json['label'] as String,
        net: intOf(json['net']),
        rentals: intOf(json['rentals']),
        occupancyPercent: intOrNull(json['occupancyPercent']),
      );

  final String vehicleId;
  final String label;
  final int net;
  final int rentals;
  final int? occupancyPercent;
}

@immutable
class OwnerStatistics {
  const OwnerStatistics({
    required this.gross,
    required this.commission,
    required this.fees,
    required this.net,
    required this.evolutionPercent,
    required this.series,
    required this.requested,
    required this.rentals,
    required this.occupancyPercent,
    required this.acceptancePercent,
    required this.ownerCancellationPercent,
    required this.responseMinutes,
    required this.vehicles,
  });

  factory OwnerStatistics.fromJson(Json json) {
    Json part(String key) => (json[key] as Json?) ?? const {};
    final revenue = part('revenue');
    final bookings = part('bookings');
    return OwnerStatistics(
      gross: intOf(revenue['gross']),
      commission: intOf(revenue['commission']),
      fees: intOf(revenue['fees']),
      net: intOf(revenue['net']),
      evolutionPercent: intOrNull(revenue['evolutionPercent']),
      series: [
        for (final point in jsonList((revenue['series'] as Json?)?['points']))
          (key: point['key'] as String, net: intOf(point['net'])),
      ],
      requested: intOf(bookings['requested']),
      rentals: intOf(bookings['rentals']),
      occupancyPercent: intOrNull(part('occupancy')['percent']),
      acceptancePercent: intOrNull(part('acceptance')['percent']),
      ownerCancellationPercent: intOrNull(part('cancellations')['ownerPercent']),
      responseMinutes: intOrNull(json['responseMinutes']),
      vehicles: jsonList(json['vehicles']).map(VehicleFigures.fromJson).toList(),
    );
  }

  final int gross;
  final int commission;
  final int fees;
  final int net;

  /// Null when the previous period earned nothing.
  final int? evolutionPercent;
  final List<({String key, int net})> series;
  final int requested;
  final int rentals;
  final int? occupancyPercent;
  final int? acceptancePercent;
  final int? ownerCancellationPercent;
  final int? responseMinutes;
  final List<VehicleFigures> vehicles;
}

@immutable
class OwnerForecast {
  const OwnerForecast({
    required this.days,
    required this.securedNet,
    required this.expectedNet,
    required this.reliable,
    required this.method,
  });

  factory OwnerForecast.fromJson(Json json) => OwnerForecast(
        days: intOf(json['days']),
        securedNet: intOf(json['securedNet']),
        expectedNet: intOf(json['expectedNet']),
        reliable: json['reliable'] as bool? ?? false,
        method: json['method'] as String? ?? '',
      );

  final int days;
  final int securedNet;
  final int expectedNet;
  final bool reliable;
  final String method;
}

/// What « Appliquer » changes on the vehicle (MFC-12J).
sealed class AdviceAction {
  const AdviceAction();

  static AdviceAction? fromJson(Json? json) => switch (json?['kind']) {
        'DAILY_PRICE' => DailyPriceAdvice(intOf(json!['dailyPrice'])),
        'PROMOTION' => PromotionAdvice(intOf(json!['discountPercent'])),
        'WEEKLY_DISCOUNT' => WeeklyDiscountAdvice(intOf(json!['weeklyDiscountPercent'])),
        _ => null,
      };

  String get effect;
}

class DailyPriceAdvice extends AdviceAction {
  const DailyPriceAdvice(this.dailyPrice);

  final int dailyPrice;

  @override
  String get effect => 'Le prix par jour passera à ${formatFcfa(dailyPrice)}.';
}

class PromotionAdvice extends AdviceAction {
  const PromotionAdvice(this.percent);

  final int percent;

  @override
  String get effect => 'Une promotion de $percent % sera ajoutée au véhicule.';
}

class WeeklyDiscountAdvice extends AdviceAction {
  const WeeklyDiscountAdvice(this.percent);

  final int percent;

  @override
  String get effect => 'Une réduction de $percent % s’appliquera dès 7 jours de location.';
}

@immutable
class OwnerAdvice {
  const OwnerAdvice({
    required this.key,
    required this.title,
    required this.explanation,
    this.action,
    this.vehicleId,
  });

  factory OwnerAdvice.fromJson(Json json) => OwnerAdvice(
        key: json['key'] as String,
        title: json['title'] as String,
        explanation: json['explanation'] as String,
        action: AdviceAction.fromJson(json['action'] as Json?),
        vehicleId: json['vehicleId'] as String?,
      );

  final String key;
  final String title;
  final String explanation;

  /// Null: the owner acts from the vehicle.
  final AdviceAction? action;
  final String? vehicleId;
}

/// What another price would bring over the next days.
@immutable
class PriceSimulation {
  const PriceSimulation({required this.days, required this.currentNet, required this.scenarioNet, this.marketMedian});

  factory PriceSimulation.fromJson(Json json) => PriceSimulation(
        days: intOf(json['days']),
        currentNet: intOf((json['current'] as Json)['net']),
        scenarioNet: intOf((json['scenario'] as Json)['net']),
        marketMedian: intOrNull(json['marketMedian']),
      );

  final int days;
  final int currentNet;
  final int scenarioNet;
  final int? marketMedian;
}

enum PromoCodeState {
  active('Actif'),
  planned('À venir'),
  ended('Terminé'),
  usedUp('Épuisé'),
  disabled('Arrêté');

  const PromoCodeState(this.label);

  final String label;
}

@immutable
class PromoCode {
  const PromoCode({
    required this.id,
    required this.code,
    required this.discountPercent,
    required this.startDate,
    required this.endDate,
    required this.uses,
    required this.isDisabled,
    this.maxUses,
    this.vehicleId,
  });

  factory PromoCode.fromJson(Json json) => PromoCode(
        id: json['id'] as String,
        code: json['code'] as String,
        discountPercent: intOf(json['discountPercent']),
        startDate: DateTime.parse(json['startDate'] as String),
        endDate: DateTime.parse(json['endDate'] as String),
        uses: intOf(json['uses']),
        isDisabled: json['disabledAt'] != null,
        maxUses: intOrNull(json['maxUses']),
        vehicleId: json['vehicleId'] as String?,
      );

  final String id;
  final String code;
  final int discountPercent;
  final DateTime startDate;

  /// Last day included.
  final DateTime endDate;
  final int uses;
  final bool isDisabled;
  final int? maxUses;

  /// Null: every vehicle.
  final String? vehicleId;

  PromoCodeState stateAt(DateTime now) {
    final today = DateTime(now.year, now.month, now.day);
    if (isDisabled) return PromoCodeState.disabled;
    if (today.isAfter(endDate)) return PromoCodeState.ended;
    if (maxUses case final max? when uses >= max) return PromoCodeState.usedUp;
    return today.isBefore(startDate) ? PromoCodeState.planned : PromoCodeState.active;
  }
}

enum ReportType {
  financial('FINANCIAL', 'Finances'),
  bookings('BOOKINGS', 'Réservations'),
  performance('PERFORMANCE', 'Performance'),
  compliance('COMPLIANCE', 'Conformité'),
  maintenance('MAINTENANCE', 'Entretien'),
  reviews('REVIEWS', 'Avis'),
  incidents('INCIDENTS', 'Incidents');

  const ReportType(this.apiName, this.label);

  final String apiName;
  final String label;

  static String labelOf(Object? apiName) =>
      values.where((type) => type.apiName == apiName).firstOrNull?.label ?? 'Rapport';
}

enum ReportFormat {
  pdf('PDF'),
  xlsx('XLSX'),
  csv('CSV');

  const ReportFormat(this.apiName);

  final String apiName;
}

enum ReportFrequency {
  weekly('WEEKLY', 'Chaque semaine'),
  monthly('MONTHLY', 'Chaque mois');

  const ReportFrequency(this.apiName, this.label);

  final String apiName;
  final String label;
}

@immutable
class OwnerReport {
  const OwnerReport({
    required this.id,
    required this.title,
    required this.format,
    required this.createdAt,
    required this.available,
  });

  factory OwnerReport.fromJson(Json json) => OwnerReport(
        id: json['id'] as String,
        title: json['title'] as String,
        format: json['format'] as String,
        createdAt: DateTime.parse(json['createdAt'] as String),
        available: json['available'] as bool? ?? false,
      );

  final String id;
  final String title;
  final String format;
  final DateTime createdAt;

  /// False once the file has expired.
  final bool available;
}

@immutable
class ReportSchedule {
  const ReportSchedule({
    required this.id,
    required this.typeLabel,
    required this.format,
    required this.frequencyLabel,
    required this.nextRunOn,
  });

  factory ReportSchedule.fromJson(Json json) => ReportSchedule(
        id: json['id'] as String,
        typeLabel: ReportType.labelOf(json['type']),
        format: json['format'] as String,
        frequencyLabel: json['frequency'] == ReportFrequency.weekly.apiName
            ? ReportFrequency.weekly.label
            : ReportFrequency.monthly.label,
        nextRunOn: DateTime.parse(json['nextRunOn'] as String),
      );

  final String id;
  final String typeLabel;
  final String format;
  final String frequencyLabel;
  final DateTime nextRunOn;
}

/// Rights given to a manager (WF-36). Money, identity and contracts stay
/// with the owner.
enum FleetPermission {
  vehicles('VEHICLES', 'Véhicules'),
  calendar('CALENDAR', 'Calendrier'),
  pricing('PRICING', 'Tarifs'),
  bookings('BOOKINGS', 'Réservations'),
  reports('REPORTS', 'Statistiques');

  const FleetPermission(this.apiName, this.label);

  final String apiName;
  final String label;

  static Set<FleetPermission> setOf(Object? names) =>
      {for (final permission in values) if ((names as List).contains(permission.apiName)) permission};
}

@immutable
class FleetManager {
  const FleetManager({
    required this.id,
    required this.phoneMasked,
    required this.permissions,
    required this.active,
    this.name,
  });

  factory FleetManager.fromJson(Json json) => FleetManager(
        id: json['id'] as String,
        name: json['name'] as String?,
        phoneMasked: json['phoneMasked'] as String,
        permissions: FleetPermission.setOf(json['permissions']),
        active: json['status'] == 'ACTIVE',
      );

  final String id;

  /// Null until the invitation is accepted.
  final String? name;
  final String phoneMasked;
  final Set<FleetPermission> permissions;
  final bool active;
}

/// The other side: a fleet this user manages, or is invited to.
@immutable
class FleetMembership {
  const FleetMembership({
    required this.id,
    required this.ownerId,
    required this.ownerName,
    required this.permissions,
    required this.active,
  });

  factory FleetMembership.fromJson(Json json) => FleetMembership(
        id: json['id'] as String,
        ownerId: json['ownerId'] as String,
        ownerName: json['ownerName'] as String? ?? 'Propriétaire',
        permissions: FleetPermission.setOf(json['permissions']),
        active: json['status'] == 'ACTIVE',
      );

  final String id;
  final String ownerId;
  final String ownerName;
  final Set<FleetPermission> permissions;
  final bool active;
}

@immutable
class ManagerAction {
  const ManagerAction({required this.id, required this.label, required this.occurredAt, this.actorName});

  factory ManagerAction.fromJson(Json json) => ManagerAction(
        id: json['id'] as String,
        actorName: json['actorName'] as String?,
        label: _actionLabel(json['permission'], json['method']),
        occurredAt: DateTime.parse(json['occurredAt'] as String),
      );

  static String _actionLabel(Object? permission, Object? method) {
    final area = FleetPermission.values.where((value) => value.apiName == permission).firstOrNull?.label ?? 'Parc';
    return '$area · ${method == 'DELETE' ? 'suppression' : 'modification'}';
  }

  final String id;
  final String? actorName;
  final String label;
  final DateTime occurredAt;
}

@immutable
class FleetEntry {
  const FleetEntry({required this.type, required this.startAt, required this.endAt});

  factory FleetEntry.fromJson(Json json) => FleetEntry(
        type: CalendarEntryType.fromApi(json['type']),
        startAt: DateTime.parse(json['startAt'] as String),
        endAt: dateOrNull(json['endAt']),
      );

  final CalendarEntryType type;
  final DateTime startAt;

  /// Null: no end known yet (maintenance).
  final DateTime? endAt;
}

@immutable
class FleetVehicle {
  const FleetVehicle({required this.vehicleId, required this.label, required this.plateNumber, required this.entries});

  factory FleetVehicle.fromJson(Json json) => FleetVehicle(
        vehicleId: json['vehicleId'] as String,
        label: json['label'] as String,
        plateNumber: json['plateNumber'] as String? ?? '',
        entries: jsonList(json['entries']).map(FleetEntry.fromJson).toList(),
      );

  final String vehicleId;
  final String label;
  final String plateNumber;
  final List<FleetEntry> entries;
}
