import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/providers.dart';
import '../../profile/data/users_repository.dart' show CloudinarySignature;
import '../domain/listing_draft.dart';
import '../domain/vehicle_summary.dart';

class ListingRepository {
  final DioClient _dio;
  ListingRepository(this._dio);

  Future<CloudinarySignature> signVehiclePhotoUpload(String publicId) async {
    final res = await _dio.raw.post<Map<String, dynamic>>(
      '/users/me/vehicle-photo/upload-signature',
      data: {'publicId': publicId},
    );
    return CloudinarySignature.fromJson(res.data!);
  }

  Future<String> createVehicle(ListingDraft draft) async {
    final orderedSlots = draft.photoUrls.keys.toList();
    final body = {
      'make': draft.make,
      'model': draft.model,
      'year': draft.year,
      'plateNumber': draft.plateNumber,
      'mileageKm': draft.mileageKm,
      'fuelType': draft.fuelType,
      'transmission': draft.transmission,
      'seats': draft.seats,
      'acAvailable': draft.acAvailable,
      'equipment': draft.equipment,
      'kmIncludedPerDay': draft.kmIncludedPerDay,
      'extraKmPriceFcfa': draft.extraKmPriceFcfa,
      'smokingForbidden': draft.smokingForbidden,
      'petsForbidden': draft.petsForbidden,
      'dailyPriceFcfa': draft.dailyPriceFcfa,
      'withDriverAvailable': draft.withDriverAvailable,
      if (draft.withDriverAvailable) 'driverDailyPriceFcfa': draft.driverDailyPriceFcfa,
      'pickupAddress': draft.pickupAddress,
      'deliveryRadiusKm': draft.deliveryRadiusKm,
      'photos': [
        for (var i = 0; i < orderedSlots.length; i++)
          {
            'slot': orderedSlots[i],
            'url': draft.photoUrls[orderedSlots[i]],
            'orderIdx': i,
          },
      ],
    };

    final res = await _dio.raw.post<Map<String, dynamic>>('/vehicles', data: body);
    final vehicleId = res.data!['id'] as String;

    if (draft.blockedDates.isNotEmpty) {
      await _dio.raw.patch('/vehicles/$vehicleId/availability', data: {'blocked': draft.blockedDates});
    }

    return vehicleId;
  }

  Future<List<VehicleSummary>> getMyVehicles() async {
    final res = await _dio.raw.get<List<dynamic>>('/users/me/vehicles');
    return (res.data ?? [])
        .cast<Map<String, dynamic>>()
        .map(VehicleSummary.fromJson)
        .toList();
  }
}

final listingRepositoryProvider = Provider<ListingRepository>(
  (ref) => ListingRepository(ref.watch(dioClientProvider)),
);
