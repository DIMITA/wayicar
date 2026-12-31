import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/data/json_api.dart';
import '../data/api_vehicle_tools_repository.dart';
import '../domain/vehicle_tools.dart';

final servicePlansProvider = FutureProvider.autoDispose.family<List<ServicePlan>, String>(
  (ref, vehicleId) async => unwrap(await ref.watch(vehicleToolsRepositoryProvider).servicePlans(vehicleId)),
);

final calendarLinkProvider = FutureProvider.autoDispose.family<String?, String>(
  (ref, vehicleId) async => unwrap(await ref.watch(vehicleToolsRepositoryProvider).calendarLink(vehicleId)),
);

final vehicleTrackerProvider = FutureProvider.autoDispose.family<VehicleTracker, String>(
  (ref, vehicleId) async => unwrap(await ref.watch(vehicleToolsRepositoryProvider).tracker(vehicleId)),
);

final bookingTrackerProvider = FutureProvider.autoDispose.family<List<TrackerAccess>, String>(
  (ref, bookingId) async => unwrap(await ref.watch(vehicleToolsRepositoryProvider).bookingTrackerAccesses(bookingId)),
);
