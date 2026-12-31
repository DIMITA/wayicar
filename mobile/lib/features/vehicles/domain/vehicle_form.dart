import 'package:flutter/foundation.dart';

import '../../../core/utils/fcfa_formatter.dart';
import 'vehicle.dart';
import 'vehicle_catalog.dart';
import 'vehicle_codes.dart';

/// Keys of [VehicleForm.values]: the API field names.
abstract final class VehicleFields {
  static const brand = 'brand';
  static const model = 'model';
  static const version = 'version';
  static const year = 'year';
  static const plateNumber = 'plateNumber';
  static const vin = 'vin';

  static const category = 'category';
  static const energy = 'energy';
  static const transmission = 'transmission';
  static const seats = 'seats';
  static const doors = 'doors';
  static const color = 'color';
  static const mileageKm = 'mileageKm';
  static const powerHp = 'powerHp';
  static const trunkLitres = 'trunkLitres';
  static const evRangeKm = 'evRangeKm';
  static const evPlugType = 'evPlugType';
  static const evChargingKw = 'evChargingKw';
  static const description = 'description';

  static const countryCode = 'countryCode';
  static const city = 'city';
  static const locationLabel = 'locationLabel';
  static const address = 'address';
  static const latitude = 'latitude';
  static const longitude = 'longitude';
  static const handoverStartTime = 'handoverStartTime';
  static const handoverEndTime = 'handoverEndTime';
  static const rentalRules = 'rentalRules';

  static const dailyPrice = 'dailyPrice';
  static const depositAmount = 'depositAmount';
  static const weeklyDiscountPercent = 'weeklyDiscountPercent';
  static const monthlyDiscountPercent = 'monthlyDiscountPercent';
  static const minRentalDays = 'minRentalDays';
  static const maxRentalDays = 'maxRentalDays';
  static const includedKmPerDay = 'includedKmPerDay';
  static const extraKmPrice = 'extraKmPrice';

  static const halfDayPrice = 'halfDayPrice';
  static const deliveryRadiusKm = 'deliveryRadiusKm';
  static const deliveryBaseFee = 'deliveryBaseFee';
  static const deliveryFeePerKm = 'deliveryFeePerKm';

  /// UI switch « livraison » (`'true'`), never sent as such.
  static const deliveryOffered = 'deliveryOffered';

  /// UI switch « kilométrage limité » (`'true'`), never sent as such.
  static const kmLimited = 'kmLimited';

  /// Error key of the coordinates pair.
  static const location = 'location';

  /// Error key of an option: `option:CHILD_SEAT`.
  static String option(String code) => 'option:$code';
}

/// Everything the owner types about a listing, as text, so a half-filled
/// form can be kept in the draft exactly as typed.
@immutable
class VehicleForm {
  const VehicleForm({this.values = const {}, this.equipment = const {}, this.options = const []});

  factory VehicleForm.fromVehicle(Vehicle vehicle) {
    String text(Object? value) => value?.toString() ?? '';
    final pricing = vehicle.pricing;
    final location = vehicle.location;
    return VehicleForm(
      values: {
        VehicleFields.brand: vehicle.brand,
        VehicleFields.model: vehicle.model,
        VehicleFields.version: text(vehicle.version),
        VehicleFields.year: text(vehicle.year),
        VehicleFields.plateNumber: vehicle.plateNumber,
        VehicleFields.vin: text(vehicle.vin),
        VehicleFields.category: text(vehicle.category),
        VehicleFields.energy: text(vehicle.energy?.apiName),
        VehicleFields.transmission: text(vehicle.transmission?.apiName),
        VehicleFields.seats: text(vehicle.seats),
        VehicleFields.doors: text(vehicle.doors),
        VehicleFields.color: text(vehicle.color),
        VehicleFields.mileageKm: text(vehicle.mileageKm),
        VehicleFields.powerHp: text(vehicle.powerHp),
        VehicleFields.trunkLitres: text(vehicle.trunkLitres),
        VehicleFields.evRangeKm: text(vehicle.evRangeKm),
        VehicleFields.evPlugType: text(vehicle.evPlugType),
        VehicleFields.evChargingKw: text(vehicle.evChargingKw),
        VehicleFields.description: text(vehicle.description),
        VehicleFields.countryCode: text(location.countryCode),
        VehicleFields.city: text(location.city),
        VehicleFields.locationLabel: text(location.locationLabel),
        VehicleFields.address: text(location.address),
        VehicleFields.latitude: text(location.latitude),
        VehicleFields.longitude: text(location.longitude),
        VehicleFields.handoverStartTime: text(vehicle.handoverStartTime),
        VehicleFields.handoverEndTime: text(vehicle.handoverEndTime),
        VehicleFields.rentalRules: text(vehicle.rentalRules),
        VehicleFields.dailyPrice: text(pricing.dailyPrice),
        VehicleFields.halfDayPrice: text(pricing.halfDayPrice),
        VehicleFields.deliveryOffered: (pricing.delivery != null).toString(),
        VehicleFields.deliveryRadiusKm: text(pricing.delivery?.radiusKm),
        VehicleFields.deliveryBaseFee: text(pricing.delivery?.baseFee),
        VehicleFields.deliveryFeePerKm: text(pricing.delivery?.feePerKm),
        // 0: not set yet, the API asks for a deposit before publishing.
        VehicleFields.depositAmount: pricing.depositAmount == 0 ? '' : text(pricing.depositAmount),
        VehicleFields.weeklyDiscountPercent: text(pricing.weeklyDiscountPercent),
        VehicleFields.monthlyDiscountPercent: text(pricing.monthlyDiscountPercent),
        VehicleFields.minRentalDays: text(pricing.minRentalDays),
        VehicleFields.maxRentalDays: text(pricing.maxRentalDays),
        VehicleFields.includedKmPerDay: text(pricing.includedKmPerDay),
        VehicleFields.extraKmPrice: text(pricing.extraKmPrice),
        VehicleFields.kmLimited: (pricing.includedKmPerDay != null).toString(),
      },
      equipment: vehicle.equipment.toSet(),
      options: vehicle.options,
    );
  }

  factory VehicleForm.fromJson(Map<String, dynamic> json) => VehicleForm(
        values: {
          for (final MapEntry(:key, :value) in ((json['values'] as Map?) ?? const {}).entries)
            if (value is String) key.toString(): value,
        },
        equipment: ((json['equipment'] as List?) ?? const []).map((code) => code.toString()).toSet(),
        options: ((json['options'] as List?) ?? const [])
            .map((item) => VehicleOption.fromJson(Map<String, dynamic>.from(item as Map)))
            .toList(),
      );

  final Map<String, String> values;
  final Set<String> equipment;
  final List<VehicleOption> options;

  String operator [](String key) => values[key] ?? '';

  Energy? get energy => Energy.fromApi(this[VehicleFields.energy]);

  /// The owner limits the daily mileage (else unlimited).
  bool get kmLimited => this[VehicleFields.kmLimited] == 'true' || this[VehicleFields.includedKmPerDay].isNotEmpty;

  bool get deliveryOffered => this[VehicleFields.deliveryOffered] == 'true';

  bool get hasCoordinates =>
      _decimal(this[VehicleFields.latitude]) != null && _decimal(this[VehicleFields.longitude]) != null;

  VehicleForm withValue(String key, String value) =>
      VehicleForm(values: {...values, key: value}, equipment: equipment, options: options);

  VehicleForm withValues(Map<String, String> changes) =>
      VehicleForm(values: {...values, ...changes}, equipment: equipment, options: options);

  VehicleForm withEquipment(Set<String> codes) => VehicleForm(values: values, equipment: codes, options: options);

  VehicleForm withOptions(List<VehicleOption> list) => VehicleForm(values: values, equipment: equipment, options: list);

  Map<String, dynamic> toJson() => {
        'values': values,
        'equipment': (equipment.toList()..sort()),
        'options': [for (final option in options) option.toJson()],
      };
}

final _plate = RegExp(r'^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$');
final _vin = RegExp(r'^[A-HJ-NPR-Z0-9]{17}$');
final _time = RegExp(r'^([01]\d|2[0-3]):[0-5]\d$');

// Same patterns as the API anomaly CONTACT_DETAILS_IN_DESCRIPTION.
final _phone = RegExp(r'(?:\+?\d[\s.-]?){8,}');
final _email = RegExp(r'[^\s@]+@[^\s@]+\.[a-z]{2,}', caseSensitive: false);
final _link = RegExp(r'\b(?:https?://|www\.)\S+', caseSensitive: false);

/// Phone, e-mail or link in a text: flagged to the moderator by the API.
bool containsContactDetails(String text) => [_phone, _email, _link].any((pattern) => pattern.hasMatch(text));

const vinMessage = 'Le numéro de châssis (VIN) doit comporter 17 caractères, sans les lettres I, O ni Q.';
const _requiredOptionPrice = 'Indiquez le tarif de l’option (0 pour une option gratuite).';

/// Integer typed by the owner; spaces (thousands) are ignored.
int? parseWhole(String text) {
  final digits = text.replaceAll(RegExp(r'[\s  ]'), '');
  return RegExp(r'^\d+$').hasMatch(digits) ? int.parse(digits) : null;
}

double? _decimal(String text) => double.tryParse(text.trim().replaceAll(',', '.'));

String _normalizeVin(String raw) => raw.toUpperCase().replaceAll(RegExp(r'\s'), '');

/// Field name → French message. Empty when the section can be saved.
Map<String, String> validateSection(
  VehicleSection section,
  VehicleForm form, {
  required VehicleCatalog catalog,
  required int currentYear,
}) =>
    switch (section) {
      VehicleSection.identity => _validateIdentity(form, currentYear),
      VehicleSection.characteristics => _validateCharacteristics(form, catalog.limits),
      VehicleSection.equipment => _validateOptions(form),
      VehicleSection.location => _validateLocation(form),
      VehicleSection.pricing => _validatePricing(form, catalog.limits),
      VehicleSection.photos || VehicleSection.documents => const {},
    };

Map<String, String> _validateIdentity(VehicleForm form, int currentYear) {
  final errors = <String, String>{};
  _requireText(errors, form, VehicleFields.brand, 60, 'Indiquez la marque du véhicule.');
  _requireText(errors, form, VehicleFields.model, 60, 'Indiquez le modèle du véhicule.');
  _maxLength(errors, form, VehicleFields.version, 60);
  final year = parseWhole(form[VehicleFields.year]);
  if (year == null || year < 1950 || year > currentYear + 1) {
    errors[VehicleFields.year] = 'Indiquez une année entre 1950 et ${currentYear + 1}.';
  }
  if (!_plate.hasMatch(form[VehicleFields.plateNumber].trim())) {
    errors[VehicleFields.plateNumber] = 'L’immatriculation doit contenir de 2 à 20 lettres ou chiffres.';
  }
  final vin = _normalizeVin(form[VehicleFields.vin]);
  if (vin.isNotEmpty && !_vin.hasMatch(vin)) errors[VehicleFields.vin] = vinMessage;
  return errors;
}

Map<String, String> _validateCharacteristics(VehicleForm form, VehicleLimits limits) {
  final errors = <String, String>{};
  if (form[VehicleFields.category].isEmpty) errors[VehicleFields.category] = 'Choisissez une catégorie.';
  if (form.energy == null) errors[VehicleFields.energy] = 'Choisissez l’énergie du véhicule.';
  if (Transmission.fromApi(form[VehicleFields.transmission]) == null) {
    errors[VehicleFields.transmission] = 'Choisissez la boîte de vitesses.';
  }
  _requireRange(errors, form, VehicleFields.seats, 1, 50, 'Indiquez un nombre de places entre 1 et 50.');
  _requireRange(errors, form, VehicleFields.doors, 1, 6, 'Indiquez un nombre de portes entre 1 et 6.');
  _requireText(errors, form, VehicleFields.color, 40, 'Indiquez la couleur du véhicule.');
  _requireRange(errors, form, VehicleFields.mileageKm, 0, 2000000, 'Indiquez le kilométrage (2 000 000 km maximum).');
  _optionalRange(errors, form, VehicleFields.powerHp, 1, 2000, 'La puissance doit être comprise entre 1 et 2 000 ch.');
  _optionalRange(errors, form, VehicleFields.trunkLitres, 0, 10000, 'Le volume du coffre doit être compris entre 0 et 10 000 litres.');
  if (form.energy?.isElectrified ?? false) {
    _optionalRange(errors, form, VehicleFields.evRangeKm, 1, 2000, 'L’autonomie doit être comprise entre 1 et 2 000 km.');
    _optionalRange(errors, form, VehicleFields.evChargingKw, 1, 400, 'La puissance de recharge doit être comprise entre 1 et 400 kW.');
    _maxLength(errors, form, VehicleFields.evPlugType, 30);
  }
  final description = form[VehicleFields.description].trim();
  if (description.length < limits.descriptionMinLength) {
    errors[VehicleFields.description] =
        'Décrivez le véhicule en ${limits.descriptionMinLength} caractères au moins.';
  } else if (description.length > 2000) {
    errors[VehicleFields.description] = 'La description ne doit pas dépasser 2 000 caractères.';
  }
  return errors;
}

Map<String, String> _validateOptions(VehicleForm form) => {
      for (final option in form.options)
        if (option.price < 0 || option.price > 1000000) VehicleFields.option(option.code): _requiredOptionPrice,
    };

Map<String, String> _validateLocation(VehicleForm form) {
  final errors = <String, String>{};
  if (form[VehicleFields.countryCode].isEmpty) errors[VehicleFields.countryCode] = 'Choisissez le pays.';
  _requireText(errors, form, VehicleFields.city, 100, 'Indiquez la ville.');
  _requireText(errors, form, VehicleFields.locationLabel, 100, 'Indiquez le quartier.');
  final address = form[VehicleFields.address].trim();
  if (address.length < 3 || address.length > 255) {
    errors[VehicleFields.address] = 'Indiquez l’adresse de remise (3 à 255 caractères).';
  }
  final latitude = _decimal(form[VehicleFields.latitude]);
  final longitude = _decimal(form[VehicleFields.longitude]);
  if (latitude == null || longitude == null) {
    errors[VehicleFields.location] = 'Indiquez la position du lieu de remise.';
  } else if (latitude.abs() > 90 || longitude.abs() > 180) {
    errors[VehicleFields.location] =
        'Coordonnées invalides : latitude entre -90 et 90, longitude entre -180 et 180.';
  }
  final start = form[VehicleFields.handoverStartTime];
  final end = form[VehicleFields.handoverEndTime];
  for (final (key, value) in [(VehicleFields.handoverStartTime, start), (VehicleFields.handoverEndTime, end)]) {
    if (value.isNotEmpty && !_time.hasMatch(value)) errors[key] = 'Indiquez une heure au format HH:MM.';
  }
  if (_time.hasMatch(start) && _time.hasMatch(end) && start.compareTo(end) >= 0) {
    errors[VehicleFields.handoverEndTime] = 'L’heure de fin doit suivre l’heure de début.';
  }
  _maxLength(errors, form, VehicleFields.rentalRules, 2000);
  return errors;
}

Map<String, String> _validatePricing(VehicleForm form, VehicleLimits limits) {
  final errors = <String, String>{};
  final daily = parseWhole(form[VehicleFields.dailyPrice]);
  if (daily == null || daily < limits.minDailyPrice || daily > limits.maxDailyPrice) {
    errors[VehicleFields.dailyPrice] = 'Le prix journalier doit être compris entre '
        '${formatFcfa(limits.minDailyPrice)} et ${formatFcfa(limits.maxDailyPrice)}.';
  }
  final deposit = parseWhole(form[VehicleFields.depositAmount]);
  if (deposit == null || deposit < limits.minDepositAmount || deposit > limits.maxDepositAmount) {
    errors[VehicleFields.depositAmount] = 'La caution doit être comprise entre '
        '${formatFcfa(limits.minDepositAmount)} et ${formatFcfa(limits.maxDepositAmount)}.';
  }
  final discountMessage = 'La réduction doit être comprise entre 0 et ${limits.maxDiscountPercent} %.';
  for (final key in [VehicleFields.weeklyDiscountPercent, VehicleFields.monthlyDiscountPercent]) {
    _optionalRange(errors, form, key, 0, limits.maxDiscountPercent, discountMessage);
  }
  _optionalRange(errors, form, VehicleFields.minRentalDays, 1, 365, 'La durée minimale doit être comprise entre 1 et 365 jours.');
  _optionalRange(errors, form, VehicleFields.maxRentalDays, 1, 365, 'La durée maximale doit être comprise entre 1 et 365 jours.');
  final min = parseWhole(form[VehicleFields.minRentalDays]) ?? 1;
  final max = parseWhole(form[VehicleFields.maxRentalDays]);
  if (max != null && max < min && !errors.containsKey(VehicleFields.maxRentalDays)) {
    errors[VehicleFields.maxRentalDays] = 'La durée maximale doit être supérieure ou égale à la durée minimale.';
  }
  _optionalRange(errors, form, VehicleFields.includedKmPerDay, 1, 10000, 'Le kilométrage inclus doit être compris entre 1 et 10 000 km par jour.');
  final limited = form[VehicleFields.includedKmPerDay].trim().isNotEmpty;
  if (form.kmLimited && !limited) {
    errors[VehicleFields.includedKmPerDay] = 'Indiquez le kilométrage inclus par jour.';
  }
  if (limited) {
    _requireRange(errors, form, VehicleFields.extraKmPrice, 0, 100000, 'Indiquez le prix du kilomètre supplémentaire.');
  }
  _optionalRange(errors, form, VehicleFields.halfDayPrice, 1, daily ?? limits.maxDailyPrice,
      'Le prix de la demi-journée ne peut pas dépasser celui de la journée.');
  if (form.deliveryOffered) _validateDelivery(errors, form, limits);
  return errors;
}

void _validateDelivery(Map<String, String> errors, VehicleForm form, VehicleLimits limits) {
  _requireRange(errors, form, VehicleFields.deliveryRadiusKm, 1, limits.maxDeliveryRadiusKm,
      'Indiquez une distance entre 1 et ${limits.maxDeliveryRadiusKm} km.');
  final base = _wholeOrNull(form, VehicleFields.deliveryBaseFee) ?? 0;
  final perKm = _wholeOrNull(form, VehicleFields.deliveryFeePerKm) ?? 0;
  final radius = _wholeOrNull(form, VehicleFields.deliveryRadiusKm) ?? 0;
  if (base < 0 || perKm < 0 || base + radius * perKm > limits.maxDeliveryFee) {
    errors[VehicleFields.deliveryBaseFee] =
        'La livraison la plus lointaine ne peut pas dépasser ${formatFcfa(limits.maxDeliveryFee)}.';
  }
}

void _requireText(Map<String, String> errors, VehicleForm form, String key, int max, String message) {
  final value = form[key].trim();
  if (value.isEmpty) {
    errors[key] = message;
  } else {
    _maxLength(errors, form, key, max);
  }
}

void _maxLength(Map<String, String> errors, VehicleForm form, String key, int max) {
  if (form[key].trim().length > max) errors[key] = '$max caractères maximum.';
}

void _requireRange(Map<String, String> errors, VehicleForm form, String key, int min, int max, String message) {
  final value = parseWhole(form[key]);
  if (value == null || value < min || value > max) errors[key] = message;
}

void _optionalRange(Map<String, String> errors, VehicleForm form, String key, int min, int max, String message) {
  if (form[key].trim().isEmpty) return;
  _requireRange(errors, form, key, min, max, message);
}

String? _textOrNull(VehicleForm form, String key) {
  final value = form[key].trim();
  return value.isEmpty ? null : value;
}

int? _wholeOrNull(VehicleForm form, String key) => parseWhole(form[key]);

/// POST /me/vehicles. The API normalises the plate (AB1234RB).
Map<String, Object?> createPayload(VehicleForm form) => {
      'brand': form[VehicleFields.brand].trim(),
      'model': form[VehicleFields.model].trim(),
      'year': parseWhole(form[VehicleFields.year]),
      'plateNumber': form[VehicleFields.plateNumber].trim().toUpperCase(),
      ...identityExtras(form),
    };

/// Identity fields that PATCH can clear with null.
Map<String, Object?> identityExtras(VehicleForm form) {
  final vin = _normalizeVin(form[VehicleFields.vin]);
  return {'version': _textOrNull(form, VehicleFields.version), 'vin': vin.isEmpty ? null : vin};
}

/// PATCH body of the identity section.
Map<String, Object?> identityPayload(VehicleForm form) => createPayload(form);

/// PATCH body of the technical characteristics. Electric fields are only
/// sent for an electric or hybrid vehicle (API rule EV_FIELDS_ON_THERMAL).
Map<String, Object?> characteristicsPayload(VehicleForm form) {
  final electrified = form.energy?.isElectrified ?? false;
  return {
    'category': _textOrNull(form, VehicleFields.category),
    'energy': _textOrNull(form, VehicleFields.energy),
    'transmission': _textOrNull(form, VehicleFields.transmission),
    'seats': _wholeOrNull(form, VehicleFields.seats),
    'doors': _wholeOrNull(form, VehicleFields.doors),
    'color': _textOrNull(form, VehicleFields.color),
    'mileageKm': _wholeOrNull(form, VehicleFields.mileageKm),
    'powerHp': _wholeOrNull(form, VehicleFields.powerHp),
    'trunkLitres': _wholeOrNull(form, VehicleFields.trunkLitres),
    'evRangeKm': electrified ? _wholeOrNull(form, VehicleFields.evRangeKm) : null,
    'evPlugType': electrified ? _textOrNull(form, VehicleFields.evPlugType) : null,
    'evChargingKw': electrified ? _wholeOrNull(form, VehicleFields.evChargingKw) : null,
    'description': _textOrNull(form, VehicleFields.description),
  };
}

/// PATCH body of the handover place. Coordinates go together.
Map<String, Object?> locationPayload(VehicleForm form) {
  final latitude = _decimal(form[VehicleFields.latitude]);
  final longitude = _decimal(form[VehicleFields.longitude]);
  return {
    'countryCode': _textOrNull(form, VehicleFields.countryCode),
    'city': _textOrNull(form, VehicleFields.city),
    'locationLabel': _textOrNull(form, VehicleFields.locationLabel),
    'address': _textOrNull(form, VehicleFields.address),
    if (latitude != null && longitude != null) ...{'latitude': latitude, 'longitude': longitude},
    'handoverStartTime': _textOrNull(form, VehicleFields.handoverStartTime),
    'handoverEndTime': _textOrNull(form, VehicleFields.handoverEndTime),
    'rentalRules': _textOrNull(form, VehicleFields.rentalRules),
  };
}

/// PUT /me/vehicles/:id/features: replaces the whole set.
Map<String, Object?> featuresPayload(VehicleForm form) => {
      'equipment': form.equipment.toList()..sort(),
      'options': [for (final option in form.options) option.toJson()],
    };

Map<String, Object?>? _deliveryPayload(VehicleForm form) => form.deliveryOffered
    ? DeliveryOffer(
        radiusKm: _wholeOrNull(form, VehicleFields.deliveryRadiusKm) ?? 0,
        baseFee: _wholeOrNull(form, VehicleFields.deliveryBaseFee) ?? 0,
        feePerKm: _wholeOrNull(form, VehicleFields.deliveryFeePerKm) ?? 0,
      ).toJson()
    : null;

/// PUT /me/vehicles/:id/pricing: replaces the whole set.
Map<String, Object?> pricingPayload(VehicleForm form) {
  final limited = form.kmLimited && form[VehicleFields.includedKmPerDay].trim().isNotEmpty;
  return {
    'dailyPrice': parseWhole(form[VehicleFields.dailyPrice]),
    'depositAmount': parseWhole(form[VehicleFields.depositAmount]),
    'weeklyDiscountPercent': _wholeOrNull(form, VehicleFields.weeklyDiscountPercent) ?? 0,
    'monthlyDiscountPercent': _wholeOrNull(form, VehicleFields.monthlyDiscountPercent) ?? 0,
    'minRentalDays': _wholeOrNull(form, VehicleFields.minRentalDays) ?? 1,
    'maxRentalDays': _wholeOrNull(form, VehicleFields.maxRentalDays),
    'includedKmPerDay': limited ? _wholeOrNull(form, VehicleFields.includedKmPerDay) : null,
    'extraKmPrice': limited ? _wholeOrNull(form, VehicleFields.extraKmPrice) : null,
    // A draft kept before these fields existed must not erase the saved offer:
    // absent means unchanged for the API, null means removed.
    if (form.values.containsKey(VehicleFields.halfDayPrice))
      'halfDayPrice': _wholeOrNull(form, VehicleFields.halfDayPrice),
    if (form.values.containsKey(VehicleFields.deliveryOffered)) 'delivery': _deliveryPayload(form),
  };
}
