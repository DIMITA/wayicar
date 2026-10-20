import 'package:flutter/foundation.dart';

import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/models/app_user.dart';
import 'vehicle_catalog.dart';
import 'vehicle_codes.dart';
import 'vehicle_form.dart';

const periodInvalidMessage = 'La date de fin doit être postérieure à la date de début.';
const periodInPastMessage = 'Cette période est déjà passée.';

/// Whole-day block from [first] to [last] (calendar dates). Null when valid.
String? validateBlock({
  required DateTime first,
  required DateTime last,
  required DateTime today,
  required VehicleLimits limits,
}) {
  if (last.isBefore(first)) return periodInvalidMessage;
  if (last.isBefore(today)) return periodInPastMessage;
  if (first.isAfter(today.add(Duration(days: limits.calendarHorizonDays)))) {
    return 'Le calendrier se gère sur ${limits.calendarHorizonDays} jours maximum.';
  }
  return null;
}

/// What the owner types in the « seasonal rate / promotion » form.
@immutable
class PriceRuleDraft {
  const PriceRuleDraft({
    required this.kind,
    required this.startDate,
    required this.endDate,
    this.dailyPrice = '',
    this.discountPercent = '',
    this.label = '',
  });

  final PriceRuleKind kind;
  final DateTime? startDate;
  final DateTime? endDate;
  final String dailyPrice;
  final String discountPercent;
  final String label;
}

Map<String, String> validatePriceRule(PriceRuleDraft draft, {required VehicleLimits limits, required DateTime today}) {
  final errors = <String, String>{};
  final start = draft.startDate;
  final end = draft.endDate;
  if (start == null) errors['startDate'] = 'Choisissez la date de début.';
  if (end == null) {
    errors['endDate'] = 'Choisissez la date de fin.';
  } else if (start != null && end.isBefore(start)) {
    errors['endDate'] = 'La date de fin doit suivre la date de début.';
  } else if (end.isBefore(today)) {
    errors['endDate'] = periodInPastMessage;
  }
  switch (draft.kind) {
    case PriceRuleKind.seasonal:
      final price = parseWhole(draft.dailyPrice);
      if (price == null || price < limits.minDailyPrice || price > limits.maxDailyPrice) {
        errors['dailyPrice'] = 'Le prix journalier doit être compris entre '
            '${formatFcfa(limits.minDailyPrice)} et ${formatFcfa(limits.maxDailyPrice)}.';
      }
    case PriceRuleKind.promotion:
      final percent = parseWhole(draft.discountPercent);
      if (percent == null || percent < 1 || percent > limits.maxDiscountPercent) {
        errors['discountPercent'] = 'La promotion doit être comprise entre 1 et ${limits.maxDiscountPercent} %.';
      }
  }
  if (draft.label.trim().length > 100) errors['label'] = '100 caractères maximum.';
  return errors;
}

Map<String, Object?> priceRulePayload(PriceRuleDraft draft) {
  final label = draft.label.trim();
  return {
    'kind': draft.kind.apiName,
    'startDate': formatApiDate(draft.startDate!),
    'endDate': formatApiDate(draft.endDate!),
    if (draft.kind == PriceRuleKind.seasonal) 'dailyPrice': parseWhole(draft.dailyPrice),
    if (draft.kind == PriceRuleKind.promotion) 'discountPercent': parseWhole(draft.discountPercent),
    if (label.isNotEmpty) 'label': label,
  };
}

/// Null when the declaration can be sent. [endAt] null: without end date.
String? validateMaintenance({required DateTime startAt, required DateTime? endAt, required String description}) {
  if (endAt != null && !endAt.isAfter(startAt)) return periodInvalidMessage;
  if (description.trim().length > 1000) return '1 000 caractères maximum.';
  return null;
}

Map<String, Object?> maintenancePayload({
  required MaintenanceType type,
  required DateTime startAt,
  required DateTime? endAt,
  required String description,
}) {
  final text = description.trim();
  return {
    'type': type.apiName,
    'startAt': startAt.toUtc().toIso8601String(),
    'endAt': ?endAt?.toUtc().toIso8601String(),
    if (text.isNotEmpty) 'description': text,
  };
}
