import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../data/vehicle_providers.dart';
import '../domain/availability_forms.dart';
import '../domain/field_errors.dart';
import '../domain/vehicle_calendar.dart';
import '../domain/vehicle_time.dart';
import 'vehicle_catalog_controller.dart';
import 'vehicle_controller.dart';

@immutable
class CalendarState {
  const CalendarState({
    required this.year,
    required this.month,
    required this.timezone,
    this.calendar = const AsyncLoading(),
  });

  final int year;
  final int month;

  /// Zone of the vehicle: every day shown is a local day there.
  final String timezone;
  final AsyncValue<VehicleCalendar> calendar;

  CalendarState copyWith({int? year, int? month, String? timezone, AsyncValue<VehicleCalendar>? calendar}) => CalendarState(
        year: year ?? this.year,
        month: month ?? this.month,
        timezone: timezone ?? this.timezone,
        calendar: calendar ?? this.calendar,
      );
}

/// ECR-11 / MFC-03D: availability month by month, owner blocks.
class VehicleCalendarController extends Notifier<CalendarState> {
  VehicleCalendarController(this.vehicleId);

  final String vehicleId;

  @override
  CalendarState build() {
    final timezone = ref.read(vehicleTimezoneProvider(vehicleId));
    // The zone is a guess until the vehicle is loaded: its days may move.
    ref.listen(vehicleTimezoneProvider(vehicleId), (_, known) {
      state = state.copyWith(timezone: known, calendar: const AsyncLoading());
      unawaited(load());
    });
    final today = localDateOf(ref.read(clockProvider)(), timezone);
    unawaited(Future.microtask(load));
    return CalendarState(year: today.year, month: today.month, timezone: timezone);
  }

  DateTime get today => localDateOf(ref.read(clockProvider)(), state.timezone);

  bool get canGoBack => DateTime(state.year, state.month).isAfter(DateTime(today.year, today.month));

  bool get canGoForward {
    final horizon = today.add(Duration(days: ref.read(catalogOrFallbackProvider).limits.calendarHorizonDays));
    return DateTime(state.year, state.month + 1).isBefore(DateTime(horizon.year, horizon.month + 1));
  }

  Future<void> load() async {
    final window = monthWindow(state.year, state.month, state.timezone);
    final result = await ref.read(vehicleRepositoryProvider).fetchCalendar(vehicleId, window);
    if (!ref.mounted) return;
    state = state.copyWith(
      calendar: switch (result) {
        Success(:final value) => AsyncData(value),
        Failure(:final failure) => AsyncError(failure, StackTrace.current),
      },
    );
  }

  Future<void> showMonth(int delta) {
    final target = DateTime(state.year, state.month + delta);
    state = state.copyWith(year: target.year, month: target.month, calendar: const AsyncLoading());
    return load();
  }

  /// Blocks the days from [first] to [last] included.
  Future<AppFailure?> block(DateTime first, DateTime last, {String? note}) async {
    final invalid = validateBlock(
      first: first,
      last: last,
      today: today,
      limits: ref.read(catalogOrFallbackProvider).limits,
    );
    if (invalid != null) return validationFailure(invalid);
    final text = note?.trim();
    final result = await ref.read(vehicleRepositoryProvider).createBlock(
          vehicleId,
          period: wholeDays(first, last, state.timezone),
          note: text == null || text.isEmpty ? null : text,
        );
    return _reloadAfter(result);
  }

  Future<AppFailure?> unblock(String blockId) async =>
      _reloadAfter(await ref.read(vehicleRepositoryProvider).deleteBlock(vehicleId, blockId));

  Future<AppFailure?> _reloadAfter(Result<Object?> result) async {
    if (result case Failure(:final failure)) return failure;
    await load();
    return null;
  }

}

final vehicleCalendarProvider =
    NotifierProvider.autoDispose.family<VehicleCalendarController, CalendarState, String>(VehicleCalendarController.new);
