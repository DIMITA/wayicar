import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/providers.dart';
import '../domain/public_vehicle_detail.dart';

class VehiclesPublicRepository {
  final DioClient _client;

  VehiclesPublicRepository(this._client);

  Future<PublicVehicleDetail> getById(String id) async {
    final res = await _client.raw.get<Map<String, dynamic>>('/vehicles/$id');
    return PublicVehicleDetail.fromJson(res.data!);
  }
}

final vehiclesPublicRepositoryProvider = Provider<VehiclesPublicRepository>(
  (ref) => VehiclesPublicRepository(ref.watch(dioClientProvider)),
);

final publicVehicleProvider =
    FutureProvider.family<PublicVehicleDetail, String>((ref, id) {
  return ref.watch(vehiclesPublicRepositoryProvider).getById(id);
});
