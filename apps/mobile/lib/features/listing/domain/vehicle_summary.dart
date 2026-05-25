class VehiclePhoto {
  final String slot;
  final String url;
  final int orderIdx;

  const VehiclePhoto({required this.slot, required this.url, this.orderIdx = 0});

  factory VehiclePhoto.fromJson(Map<String, dynamic> j) => VehiclePhoto(
    slot: j['slot'] as String,
    url: j['url'] as String,
    orderIdx: (j['orderIdx'] as int?) ?? 0,
  );
}

class VehicleSummary {
  final String id;
  final String make;
  final String model;
  final int year;
  final String? plateNumber;
  final int dailyPriceFcfa;
  final String pickupAddress;
  final int seats;
  final String transmission;
  final String fuelType;
  final String status; // pending | approved | rejected
  final String? rejectReason;
  final List<VehiclePhoto> photos;
  final DateTime createdAt;

  const VehicleSummary({
    required this.id,
    required this.make,
    required this.model,
    required this.year,
    this.plateNumber,
    required this.dailyPriceFcfa,
    required this.pickupAddress,
    required this.seats,
    required this.transmission,
    required this.fuelType,
    required this.status,
    this.rejectReason,
    this.photos = const [],
    required this.createdAt,
  });

  String? get thumbnailUrl =>
      photos.where((p) => p.slot == 'front').firstOrNull?.url;

  factory VehicleSummary.fromJson(Map<String, dynamic> j) => VehicleSummary(
    id: j['id'] as String,
    make: j['make'] as String,
    model: j['model'] as String,
    year: j['year'] as int,
    plateNumber: j['plateNumber'] as String?,
    dailyPriceFcfa: j['dailyPriceFcfa'] as int,
    pickupAddress: j['pickupAddress'] as String,
    seats: j['seats'] as int,
    transmission: j['transmission'] as String,
    fuelType: j['fuelType'] as String,
    status: j['status'] as String,
    rejectReason: j['rejectReason'] as String?,
    photos: (j['photos'] as List?)
            ?.cast<Map<String, dynamic>>()
            .map(VehiclePhoto.fromJson)
            .toList() ??
        const [],
    createdAt: DateTime.parse(j['createdAt'] as String),
  );
}
