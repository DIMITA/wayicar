import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../data/vehicle_providers.dart';
import '../domain/availability_forms.dart';
import '../domain/field_errors.dart';
import '../domain/vehicle_records.dart';
import '../domain/vehicle_time.dart';
import 'vehicle_controller.dart';
import 'vehicle_catalog_controller.dart';

/// Seasonal rates and promotions (MFC-03E).
class PriceRulesController extends AsyncNotifier<List<PriceRule>> {
  PriceRulesController(this.vehicleId);

  final String vehicleId;

  @override
  Future<List<PriceRule>> build() async => switch (await ref.read(vehicleRepositoryProvider).fetchPriceRules(vehicleId)) {
        Success(:final value) => value,
        Failure(:final failure) => throw failure,
      };

  Future<AppFailure?> create(PriceRuleDraft draft) async {
    final errors = validatePriceRule(
      draft,
      limits: ref.read(catalogOrFallbackProvider).limits,
      today: dateOnly(ref.read(clockProvider)()),
    );
    if (errors.isNotEmpty) return FieldErrors(errors);
    return _reloadAfter(await ref.read(vehicleRepositoryProvider).createPriceRule(vehicleId, priceRulePayload(draft)));
  }

  Future<AppFailure?> delete(String ruleId) async =>
      _reloadAfter(await ref.read(vehicleRepositoryProvider).deletePriceRule(vehicleId, ruleId));

  Future<AppFailure?> _reloadAfter(Result<Object?> result) async {
    if (result case Failure(:final failure)) return failure;
    ref.invalidateSelf();
    await future;
    return null;
  }
}

final priceRulesProvider =
    AsyncNotifierProvider.autoDispose.family<PriceRulesController, List<PriceRule>, String>(PriceRulesController.new);

/// Server quote of a rental, seasonal rates and promotions included. Null
/// until a simulation is asked.
class QuoteSimulationController extends Notifier<AsyncValue<VehicleQuote>?> {
  QuoteSimulationController(this.vehicleId);

  final String vehicleId;

  /// Pick-up and return at the same hour: one day per 24 hours.
  static const _handoverHour = 10;

  @override
  AsyncValue<VehicleQuote>? build() => null;

  Future<AppFailure?> simulate(DateTime pickUp, DateTime returnDay, {List<String> options = const []}) async {
    if (!returnDay.isAfter(pickUp)) return validationFailure(periodInvalidMessage);
    final timezone = ref.read(vehicleTimezoneProvider(vehicleId));
    final period = Period(
      localTimeUtc(pickUp, _handoverHour, 0, timezone),
      localTimeUtc(returnDay, _handoverHour, 0, timezone),
    );
    state = const AsyncLoading();
    final result = await ref.read(vehicleRepositoryProvider).quote(vehicleId, period: period, options: options);
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(value);
        return null;
      case Failure(:final failure):
        state = AsyncError(failure, StackTrace.current);
        return failure;
    }
  }
}

final quoteSimulationProvider = NotifierProvider.autoDispose
    .family<QuoteSimulationController, AsyncValue<VehicleQuote>?, String>(QuoteSimulationController.new);
