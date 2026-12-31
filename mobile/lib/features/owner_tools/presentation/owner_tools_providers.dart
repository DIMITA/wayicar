import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/utils/clock.dart';
import '../../../shared/data/json_api.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/api_owner_tools_repository.dart';
import '../domain/owner_tools.dart';
import '../domain/owner_tools_repository.dart';

/// Read again when the fleet on screen changes (WF-36).
OwnerToolsRepository _repositoryOfFleet(Ref ref) {
  ref.watch(currentUserIdProvider);
  return ref.watch(ownerToolsRepositoryProvider);
}

final ownerStatisticsProvider = FutureProvider.autoDispose.family<OwnerStatistics, StatisticsPeriod>((ref, period) async {
  final today = ref.read(clockProvider)();
  return unwrap(await _repositoryOfFleet(ref).statistics(from: period.startFrom(today), to: today));
});

final ownerForecastProvider = FutureProvider.autoDispose.family<OwnerForecast, int>(
  (ref, days) async => unwrap(await _repositoryOfFleet(ref).forecast(days)),
);

final ownerAdviceProvider = FutureProvider.autoDispose<List<OwnerAdvice>>(
  (ref) async => unwrap(await _repositoryOfFleet(ref).advice()),
);

final promoCodesProvider = FutureProvider.autoDispose<List<PromoCode>>(
  (ref) async => unwrap(await _repositoryOfFleet(ref).promoCodes()),
);

/// Weeks counted from the current one.
final fleetCalendarProvider = FutureProvider.autoDispose.family<List<FleetVehicle>, DateTime>(
  (ref, monday) async => unwrap(await _repositoryOfFleet(ref).calendar(
    from: monday,
    to: DateTime(monday.year, monday.month, monday.day + 6),
  )),
);

final ownerReportsProvider = FutureProvider.autoDispose<(List<OwnerReport>, List<ReportSchedule>)>((ref) async {
  final repository = _repositoryOfFleet(ref);
  final (reports, schedules) = await (repository.reports(), repository.reportSchedules()).wait;
  return (unwrap(reports), unwrap(schedules));
});

final fleetManagersProvider = FutureProvider.autoDispose<(List<FleetManager>, List<ManagerAction>)>((ref) async {
  final repository = ref.watch(ownerToolsRepositoryProvider);
  final (managers, actions) = await (repository.managers(), repository.managerActions()).wait;
  return (unwrap(managers), unwrap(actions));
});

final fleetMembershipsProvider = FutureProvider.autoDispose<List<FleetMembership>>(
  (ref) async => unwrap(await ref.watch(ownerToolsRepositoryProvider).memberships()),
);
