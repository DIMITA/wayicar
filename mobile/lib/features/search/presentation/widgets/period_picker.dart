import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/utils/clock.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../domain/search_period.dart';
import '../catalog_vehicle_controller.dart';

/// Opens the French date and time pickers; null when cancelled or invalid.
typedef PeriodPicker = Future<RentalPeriod?> Function(BuildContext context, {RentalPeriod? initial});

/// Overridable in widget tests, which cannot drive the native dialogs.
final periodPickerProvider = Provider<PeriodPicker>((ref) {
  return (context, {initial}) => _pickPeriod(context, now: ref.read(clockProvider)(), initial: initial);
});

const _defaultHour = 9;

Future<RentalPeriod?> _pickPeriod(BuildContext context, {required DateTime now, RentalPeriod? initial}) async {
  final today = dateOnly(now.toLocal());
  final range = await showDateRangePicker(
    context: context,
    firstDate: today,
    lastDate: today.add(const Duration(days: searchHorizonDays)),
    initialDateRange: initial == null
        ? null
        : DateTimeRange(start: dateOnly(initial.startAt.toLocal()), end: dateOnly(initial.endAt.toLocal())),
    helpText: 'Choisissez vos dates',
    saveText: 'Valider',
    fieldStartLabelText: 'Début',
    fieldEndLabelText: 'Fin',
  );
  if (range == null || !context.mounted) return null;
  final startTime = await _pickTime(
    context,
    help: 'Heure de prise en charge',
    initial: initial == null ? null : TimeOfDay.fromDateTime(initial.startAt.toLocal()),
  );
  if (startTime == null || !context.mounted) return null;
  final endTime = await _pickTime(
    context,
    help: 'Heure de restitution',
    initial: initial == null ? startTime : TimeOfDay.fromDateTime(initial.endAt.toLocal()),
  );
  if (endTime == null || !context.mounted) return null;
  final startAt = atTimeOfDay(range.start, hour: startTime.hour, minute: startTime.minute);
  final endAt = atTimeOfDay(range.end, hour: endTime.hour, minute: endTime.minute);
  final error = validateSearchPeriod(startAt, endAt, now);
  if (error != null) {
    showMessage(context, error);
    return null;
  }
  return RentalPeriod(startAt.toUtc(), endAt.toUtc());
}

Future<TimeOfDay?> _pickTime(BuildContext context, {required String help, TimeOfDay? initial}) => showTimePicker(
      context: context,
      initialTime: initial ?? const TimeOfDay(hour: _defaultHour, minute: 0),
      helpText: help,
      confirmText: 'Valider',
      cancelText: 'Annuler',
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
        child: child!,
      ),
    );
