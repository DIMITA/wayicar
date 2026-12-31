import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../vehicles/domain/vehicle_records.dart';
import '../../vehicles/domain/vehicle_time.dart';
import '../data/search_local_store.dart';
import '../data/search_providers.dart';
import '../domain/catalog_vehicle.dart';
import '../domain/search_criteria.dart';
import '../domain/search_period.dart';
import 'search_map_controller.dart';
import 'search_results_controller.dart';

/// The public sheet (MFC-03G): the API first, the offline copy when the
/// network is missing.
class CatalogVehicleController extends AsyncNotifier<CatalogVehicle> {
  CatalogVehicleController(this.vehicleId);

  final String vehicleId;

  @override
  Future<CatalogVehicle> build() async {
    final store = ref.read(searchLocalStoreProvider);
    switch (await ref.read(searchRepositoryProvider).vehicle(vehicleId)) {
      case Success(:final value):
        await store.writeVehicle(value);
        return value;
      case Failure(:final failure):
        final cached = failure.isNetwork ? store.readVehicle(vehicleId) : null;
        if (cached == null) throw failure;
        return cached;
    }
  }
}

final catalogVehicleProvider =
    AsyncNotifierProvider.autoDispose.family<CatalogVehicleController, CatalogVehicle, String>(
  CatalogVehicleController.new,
);

@immutable
class RentalPeriod {
  const RentalPeriod(this.startAt, this.endAt);

  final DateTime startAt;
  final DateTime endAt;

  String get label => formatSearchPeriod(startAt, endAt);
}

/// The dates quoted on the sheet: those of the search, changeable there.
class RentalPeriodController extends Notifier<RentalPeriod?> {
  RentalPeriodController(this.vehicleId);

  final String vehicleId;

  @override
  RentalPeriod? build() {
    final criteria = ref.read(searchResultsProvider).criteria;
    if (criteria == null || !criteria.hasPeriod) return null;
    return RentalPeriod(criteria.startAt!, criteria.endAt!);
  }

  void choose(DateTime startAt, DateTime endAt) => state = RentalPeriod(startAt.toUtc(), endAt.toUtc());
}

final rentalPeriodProvider =
    NotifierProvider.autoDispose.family<RentalPeriodController, RentalPeriod?, String>(RentalPeriodController.new);

/// The MFC-03E quote of the chosen dates; null without dates.
final vehicleQuoteProvider = FutureProvider.autoDispose.family<VehicleQuote?, String>((ref, vehicleId) async {
  final period = ref.watch(rentalPeriodProvider(vehicleId));
  if (period == null) return null;
  final result =
      await ref.watch(searchRepositoryProvider).quote(vehicleId, startAt: period.startAt, endAt: period.endAt);
  return switch (result) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});

@immutable
class PublicCalendarState {
  const PublicCalendarState({
    required this.year,
    required this.month,
    this.availability = const AsyncLoading(),
    this.busyDays = const {},
  });

  final int year;
  final int month;
  final AsyncValue<PublicAvailability> availability;

  /// Local days of the month with a booking, a block or a maintenance.
  final Set<int> busyDays;
}

typedef CalendarKey = ({String vehicleId, String timezone});

/// Public availability (MFC-03D) month by month, in the vehicle's zone.
class PublicCalendarController extends Notifier<PublicCalendarState> {
  PublicCalendarController(this.key);

  final CalendarKey key;

  DateTime get today => localDateOf(ref.read(clockProvider)(), key.timezone);

  @override
  PublicCalendarState build() {
    unawaited(Future.microtask(_load));
    return PublicCalendarState(year: today.year, month: today.month);
  }

  bool get canGoBack => DateTime(state.year, state.month).isAfter(DateTime(today.year, today.month));

  bool get canGoForward {
    final horizon = today.add(const Duration(days: searchHorizonDays));
    return DateTime(state.year, state.month + 1).isBefore(DateTime(horizon.year, horizon.month + 1));
  }

  Future<void> showMonth(int delta) {
    final target = DateTime(state.year, state.month + delta);
    state = PublicCalendarState(year: target.year, month: target.month);
    return _load();
  }

  Future<void> _load() async {
    final (year, month) = (state.year, state.month);
    final window = monthWindow(year, month, key.timezone);
    final result = await ref.read(searchRepositoryProvider).availability(key.vehicleId, window);
    if (!ref.mounted || state.year != year || state.month != month) return;
    state = switch (result) {
      Success(:final value) => PublicCalendarState(
          year: year,
          month: month,
          availability: AsyncData(value),
          busyDays: value.busyDays(year, month, key.timezone),
        ),
      Failure(:final failure) =>
        PublicCalendarState(year: year, month: month, availability: AsyncError(failure, StackTrace.current)),
    };
  }
}

final publicCalendarProvider = NotifierProvider.autoDispose
    .family<PublicCalendarController, PublicCalendarState, CalendarKey>(PublicCalendarController.new);

/// Public position (≈ 100 m grid) seen in the results or on the map: the
/// sheet itself never carries coordinates.
final approximatePositionProvider = Provider.autoDispose.family<GeoPoint?, String>((ref, vehicleId) {
  final search = ref.watch(searchResultsProvider);
  final results = [...search.results, ...?search.alternatives?.results];
  for (final result in results) {
    if (result.id == vehicleId) return result.approximate;
  }
  for (final point in ref.watch(searchMapProvider).points) {
    if (point.id == vehicleId) return point.position;
  }
  return null;
});
