import 'search_result.dart';

class PublicVehicleHost {
  final String id;
  final String firstName;
  final String? photoUrl;
  final int memberSinceYear;

  const PublicVehicleHost({
    required this.id,
    required this.firstName,
    this.photoUrl,
    required this.memberSinceYear,
  });

  factory PublicVehicleHost.fromJson(Map<String, dynamic> j) => PublicVehicleHost(
        id: j['id'] as String,
        firstName: j['firstName'] as String,
        photoUrl: j['photoUrl'] as String?,
        memberSinceYear: j['memberSinceYear'] as int,
      );
}

class PublicVehicleDetail {
  final String id;
  final String make;
  final String model;
  final int year;
  final int mileageKm;
  final String fuelType;
  final String transmission;
  final int seats;
  final bool acAvailable;
  final List<String> equipment;
  final int kmIncludedPerDay;
  final int extraKmPriceFcfa;
  final bool smokingForbidden;
  final bool petsForbidden;
  final int dailyPriceFcfa;
  final bool withDriverAvailable;
  final int? driverDailyPriceFcfa;
  final String pickupAddress;
  final double? pickupLat;
  final double? pickupLng;
  final int deliveryRadiusKm;
  final List<SearchPhoto> photos;
  final PublicVehicleHost host;

  String? get thumbnailUrl =>
      photos.where((p) => p.slot == 'front').map((p) => p.url).firstOrNull;

  const PublicVehicleDetail({
    required this.id,
    required this.make,
    required this.model,
    required this.year,
    required this.mileageKm,
    required this.fuelType,
    required this.transmission,
    required this.seats,
    required this.acAvailable,
    required this.equipment,
    required this.kmIncludedPerDay,
    required this.extraKmPriceFcfa,
    required this.smokingForbidden,
    required this.petsForbidden,
    required this.dailyPriceFcfa,
    required this.withDriverAvailable,
    this.driverDailyPriceFcfa,
    required this.pickupAddress,
    this.pickupLat,
    this.pickupLng,
    required this.deliveryRadiusKm,
    required this.photos,
    required this.host,
  });

  factory PublicVehicleDetail.fromJson(Map<String, dynamic> j) => PublicVehicleDetail(
        id: j['id'] as String,
        make: j['make'] as String,
        model: j['model'] as String,
        year: j['year'] as int,
        mileageKm: j['mileageKm'] as int,
        fuelType: j['fuelType'] as String,
        transmission: j['transmission'] as String,
        seats: j['seats'] as int,
        acAvailable: j['acAvailable'] as bool,
        equipment: (j['equipment'] as List?)?.cast<String>() ?? const [],
        kmIncludedPerDay: j['kmIncludedPerDay'] as int,
        extraKmPriceFcfa: j['extraKmPriceFcfa'] as int,
        smokingForbidden: j['smokingForbidden'] as bool,
        petsForbidden: j['petsForbidden'] as bool,
        dailyPriceFcfa: j['dailyPriceFcfa'] as int,
        withDriverAvailable: j['withDriverAvailable'] as bool,
        driverDailyPriceFcfa: j['driverDailyPriceFcfa'] as int?,
        pickupAddress: j['pickupAddress'] as String,
        pickupLat: j['pickupLat'] == null
            ? null
            : double.tryParse(j['pickupLat'].toString()),
        pickupLng: j['pickupLng'] == null
            ? null
            : double.tryParse(j['pickupLng'].toString()),
        deliveryRadiusKm: j['deliveryRadiusKm'] as int,
        photos: (j['photos'] as List?)
                ?.cast<Map<String, dynamic>>()
                .map(SearchPhoto.fromJson)
                .toList() ??
            const [],
        host: PublicVehicleHost.fromJson(j['host'] as Map<String, dynamic>),
      );
}
