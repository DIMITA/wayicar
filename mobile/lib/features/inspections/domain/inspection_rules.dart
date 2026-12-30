import '../../../core/utils/fcfa_formatter.dart';
import '../../bookings/domain/booking_codes.dart';
import 'inspection.dart';

/// Where an inspection stands for the person looking at it.
enum InspectionProgress { toComplete, toSign, waitingOther, refused, validated }

InspectionProgress progressOf(Inspection inspection) {
  if (inspection.status.locked) return InspectionProgress.validated;
  if (inspection.signedByMe) return InspectionProgress.waitingOther;
  if (inspection.missing.isNotEmpty) return InspectionProgress.toComplete;
  if (inspection.status == InspectionStatus.refused) return InspectionProgress.refused;
  return InspectionProgress.toSign;
}

InspectionParty partyOf(BookingRole role) => role == BookingRole.owner ? InspectionParty.owner : InspectionParty.renter;

/// The other party already validated the version on screen (screen 17 :
/// « Sènan a validé l’état des lieux »).
bool counterpartSigned(Inspection inspection, BookingRole role) =>
    inspection.signedBy.any((party) => party != partyOf(role));

/// Main button of the screen 17, by moment and role.
String signLabel(InspectionPhase phase, BookingRole role) => switch ((phase, role)) {
      (InspectionPhase.checkIn, BookingRole.owner) => 'Valider et remettre le véhicule',
      (InspectionPhase.checkIn, _) => 'Valider et prendre le véhicule',
      (InspectionPhase.checkOut, BookingRole.owner) => 'Valider le retour du véhicule',
      (InspectionPhase.checkOut, _) => 'Valider et rendre le véhicule',
    };

String _missingItemLabel(String code) => switch (code) {
      'MILEAGE' => 'kilométrage',
      'FUEL_LEVEL' => 'niveau de carburant',
      _ when code.startsWith('PHOTO_') => 'photo ${InspectionZone.fromApi(code.substring(6)).label}',
      _ => code,
    };

/// « Il manque : photo Intérieur, kilométrage. »
String missingSummary(List<String> missing) => 'Il manque : ${missing.map(_missingItemLabel).join(', ')}.';

String fuelLabel(Object? level) => FuelLevel.fromApi(level)?.label ?? '—';

const _accessoryLabels = {
  'KEYS': 'Clés',
  'SPARE_KEY': 'Double des clés',
  'REGISTRATION': 'Carte grise',
  'INSURANCE': 'Attestation d’assurance',
  'SPARE_WHEEL': 'Roue de secours',
  'JACK': 'Cric',
  'WARNING_TRIANGLE': 'Triangle',
  'FIRST_AID_KIT': 'Trousse de secours',
  'CHILD_SEAT': 'Siège enfant',
  'CHARGING_CABLE': 'Câble de recharge',
};

String accessoryLabel(String code) => _accessoryLabels[code] ?? code;

String _fraction(int quarters) => switch (quarters) {
      1 => '¼ réservoir',
      2 => '½ réservoir',
      3 => '¾ réservoir',
      _ => 'réservoir entier',
    };

/// « 2 h 10 », « 45 min ».
String _duration(int minutes) {
  final hours = minutes ~/ 60;
  final rest = minutes % 60;
  if (hours == 0) return '$rest min';
  return rest == 0 ? '$hours h' : '$hours h ${rest.toString().padLeft(2, '0')}';
}

/// Label of a fee line of the return (screen 26).
String claimLineLabel(ClaimLine line, List<InspectionDamage> damages) => switch (line.kind) {
      ClaimLine.extraMileage => '${formatThousands(line.quantity)}\u00a0km × ${formatFcfa(line.unitAmount)}',
      ClaimLine.fuel => 'Carburant manquant (${_fraction(line.quantity)})',
      ClaimLine.lateReturn =>
        'Retard de ${_duration(line.lateMinutes ?? 0)} (${line.quantity} h × ${formatFcfa(line.unitAmount)})',
      ClaimLine.damage => _damageLabel(line.damageId, damages),
      _ => line.kind,
    };

String _damageLabel(String? id, List<InspectionDamage> damages) {
  for (final damage in damages) {
    if (damage.id == id) return '${damage.type.label} · ${damage.zone.label}';
  }
  return 'Dommage';
}

ClaimLine? _line(InspectionReport report, String kind) {
  for (final line in report.lines) {
    if (line.kind == kind) return line;
  }
  return null;
}

/// Under the mileage row of the comparison: « 580 km parcourus sur 750 km
/// inclus », « 910 km parcourus, dont 160 km au-delà des 750 inclus ».
String? mileageSummary(InspectionReport report, {int? includedKm}) {
  final item = report.item(ComparisonItem.mileage);
  if (item == null) return null;
  final driven = '${formatThousands(item.delta)}\u00a0km parcourus';
  final included = includedKm == null ? null : formatThousands(includedKm);
  final extra = _line(report, ClaimLine.extraMileage);
  if (extra != null) {
    final limit = included == null ? 'du forfait' : 'des $included inclus';
    return '$driven, dont ${formatThousands(extra.quantity)}\u00a0km au-delà $limit';
  }
  return included == null ? driven : '$driven sur $included\u00a0km inclus';
}

/// Under the fuel row, only when the tank came back lower.
String? fuelSummary(InspectionReport report) {
  final item = report.item(ComparisonItem.fuel);
  if (item == null || item.delta <= 0) return null;
  return switch (FuelLevel.fromApi(item.checkOut)) {
    FuelLevel.empty => 'Réservoir rendu vide',
    FuelLevel.quarter => 'Réservoir rendu au quart',
    FuelLevel.half => 'Réservoir rendu à moitié',
    FuelLevel.threeQuarters => 'Réservoir rendu aux trois quarts',
    _ => null,
  };
}

/// Figma 27 is about damage only; other fees belong to the table of 26.
bool isDamageClaim(InspectionReport report) =>
    report.lines.isNotEmpty && report.lines.every((line) => line.kind == ClaimLine.damage);
