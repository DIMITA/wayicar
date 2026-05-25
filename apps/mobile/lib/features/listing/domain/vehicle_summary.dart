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
  final String? thumbnailUrl;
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
    this.thumbnailUrl,
    required this.createdAt,
  });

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
    thumbnailUrl: (j['photos'] as List?)
        ?.cast<Map<String, dynamic>>()
        .where((p) => p['slot'] == 'front')
        .map((p) => p['url'] as String)
        .firstOrNull,
    createdAt: DateTime.parse(j['createdAt'] as String),
  );
}
