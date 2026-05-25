import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/listing_repository.dart';
import '../domain/vehicle_summary.dart';

final currentUserVehiclesProvider = FutureProvider<List<VehicleSummary>>((ref) async {
  return ref.watch(listingRepositoryProvider).getMyVehicles();
});
