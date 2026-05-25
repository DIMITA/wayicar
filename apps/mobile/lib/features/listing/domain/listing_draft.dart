import 'package:hive/hive.dart';

class ListingDraft extends HiveObject {
  String? make;
  String? model;
  int? year;
  String? plateNumber;
  int? mileageKm;
  String? fuelType;
  String? transmission;
  int? seats;
  bool? acAvailable;
  List<String> equipment;
  int kmIncludedPerDay;
  int extraKmPriceFcfa;
  bool smokingForbidden;
  bool petsForbidden;
  int? dailyPriceFcfa;
  bool withDriverAvailable;
  int? driverDailyPriceFcfa;
  String? pickupAddress;
  int deliveryRadiusKm;
  Map<String, String> photoUrls;
  List<String> blockedDates;
  String currentStep;
  DateTime updatedAt;

  ListingDraft({
    this.make,
    this.model,
    this.year,
    this.plateNumber,
    this.mileageKm,
    this.fuelType,
    this.transmission,
    this.seats,
    this.acAvailable,
    required this.equipment,
    required this.kmIncludedPerDay,
    required this.extraKmPriceFcfa,
    required this.smokingForbidden,
    required this.petsForbidden,
    this.dailyPriceFcfa,
    required this.withDriverAvailable,
    this.driverDailyPriceFcfa,
    this.pickupAddress,
    required this.deliveryRadiusKm,
    required this.photoUrls,
    required this.blockedDates,
    required this.currentStep,
    required this.updatedAt,
  });

  factory ListingDraft.empty() => ListingDraft(
        equipment: <String>[],
        kmIncludedPerDay: 200,
        extraKmPriceFcfa: 0,
        smokingForbidden: true,
        petsForbidden: false,
        withDriverAvailable: false,
        deliveryRadiusKm: 0,
        photoUrls: <String, String>{},
        blockedDates: <String>[],
        currentStep: 'basics',
        updatedAt: DateTime.now(),
      );
}

class ListingDraftAdapter extends TypeAdapter<ListingDraft> {
  @override
  int get typeId => 1;

  @override
  ListingDraft read(BinaryReader reader) {
    final fields = <int, dynamic>{
      for (int i = 0; i < reader.readByte(); i++)
        reader.readByte(): reader.read(),
    };
    return ListingDraft(
      make: fields[0] as String?,
      model: fields[1] as String?,
      year: fields[2] as int?,
      plateNumber: fields[3] as String?,
      mileageKm: fields[4] as int?,
      fuelType: fields[5] as String?,
      transmission: fields[6] as String?,
      seats: fields[7] as int?,
      acAvailable: fields[8] as bool?,
      equipment: (fields[9] as List?)?.cast<String>() ?? <String>[],
      kmIncludedPerDay: fields[10] as int? ?? 200,
      extraKmPriceFcfa: fields[11] as int? ?? 0,
      smokingForbidden: fields[12] as bool? ?? true,
      petsForbidden: fields[13] as bool? ?? false,
      dailyPriceFcfa: fields[14] as int?,
      withDriverAvailable: fields[15] as bool? ?? false,
      driverDailyPriceFcfa: fields[16] as int?,
      pickupAddress: fields[17] as String?,
      deliveryRadiusKm: fields[18] as int? ?? 0,
      photoUrls: (fields[19] as Map?)?.cast<String, String>() ?? <String, String>{},
      blockedDates: (fields[20] as List?)?.cast<String>() ?? <String>[],
      currentStep: fields[21] as String? ?? 'basics',
      updatedAt: fields[22] as DateTime? ?? DateTime.now(),
    );
  }

  @override
  void write(BinaryWriter writer, ListingDraft obj) {
    writer.writeByte(23);
    writer
      ..writeByte(0)..write(obj.make)
      ..writeByte(1)..write(obj.model)
      ..writeByte(2)..write(obj.year)
      ..writeByte(3)..write(obj.plateNumber)
      ..writeByte(4)..write(obj.mileageKm)
      ..writeByte(5)..write(obj.fuelType)
      ..writeByte(6)..write(obj.transmission)
      ..writeByte(7)..write(obj.seats)
      ..writeByte(8)..write(obj.acAvailable)
      ..writeByte(9)..write(obj.equipment)
      ..writeByte(10)..write(obj.kmIncludedPerDay)
      ..writeByte(11)..write(obj.extraKmPriceFcfa)
      ..writeByte(12)..write(obj.smokingForbidden)
      ..writeByte(13)..write(obj.petsForbidden)
      ..writeByte(14)..write(obj.dailyPriceFcfa)
      ..writeByte(15)..write(obj.withDriverAvailable)
      ..writeByte(16)..write(obj.driverDailyPriceFcfa)
      ..writeByte(17)..write(obj.pickupAddress)
      ..writeByte(18)..write(obj.deliveryRadiusKm)
      ..writeByte(19)..write(obj.photoUrls)
      ..writeByte(20)..write(obj.blockedDates)
      ..writeByte(21)..write(obj.currentStep)
      ..writeByte(22)..write(obj.updatedAt);
  }
}
