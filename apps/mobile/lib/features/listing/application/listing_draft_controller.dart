import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive/hive.dart';
import '../domain/listing_draft.dart';

class ListingDraftController extends StateNotifier<ListingDraft?> {
  final Box<ListingDraft> _box;

  ListingDraftController(this._box) : super(_box.get('current'));

  Future<void> _persist(ListingDraft draft) async {
    draft.updatedAt = DateTime.now();
    await _box.put('current', draft);
    state = draft;
  }

  ListingDraft _ensure() => state ?? ListingDraft.empty();

  Future<void> updateBasics({
    required String make,
    required String model,
    required int year,
    required String plateNumber,
    required int mileageKm,
  }) async {
    final d = _ensure();
    d.make = make;
    d.model = model;
    d.year = year;
    d.plateNumber = plateNumber;
    d.mileageKm = mileageKm;
    d.currentStep = 'specs';
    await _persist(d);
  }

  Future<void> updateSpecs({
    required String fuelType,
    required String transmission,
    required int seats,
    required bool acAvailable,
  }) async {
    final d = _ensure();
    d.fuelType = fuelType;
    d.transmission = transmission;
    d.seats = seats;
    d.acAvailable = acAvailable;
    d.currentStep = 'equipment';
    await _persist(d);
  }

  Future<void> updateEquipment({
    required List<String> equipment,
    required int kmIncludedPerDay,
    required int extraKmPriceFcfa,
    required bool smokingForbidden,
    required bool petsForbidden,
  }) async {
    final d = _ensure();
    d.equipment = equipment;
    d.kmIncludedPerDay = kmIncludedPerDay;
    d.extraKmPriceFcfa = extraKmPriceFcfa;
    d.smokingForbidden = smokingForbidden;
    d.petsForbidden = petsForbidden;
    d.currentStep = 'photos';
    await _persist(d);
  }

  Future<void> addPhoto(String slot, String url) async {
    final d = _ensure();
    d.photoUrls = {...d.photoUrls, slot: url};
    if (d.photoUrls.length == 6) d.currentStep = 'pricing';
    await _persist(d);
  }

  Future<void> removePhoto(String slot) async {
    final d = _ensure();
    d.photoUrls = {...d.photoUrls}..remove(slot);
    await _persist(d);
  }

  Future<void> updatePricing({
    required int dailyPriceFcfa,
    required bool withDriverAvailable,
    int? driverDailyPriceFcfa,
    required String pickupAddress,
    required int deliveryRadiusKm,
  }) async {
    final d = _ensure();
    d.dailyPriceFcfa = dailyPriceFcfa;
    d.withDriverAvailable = withDriverAvailable;
    d.driverDailyPriceFcfa = driverDailyPriceFcfa;
    d.pickupAddress = pickupAddress;
    d.deliveryRadiusKm = deliveryRadiusKm;
    d.currentStep = 'availability';
    await _persist(d);
  }

  Future<void> setBlockedDates(List<String> dates) async {
    final d = _ensure();
    d.blockedDates = dates;
    d.currentStep = 'review';
    await _persist(d);
  }

  Future<void> clear() async {
    await _box.delete('current');
    state = null;
  }
}

final listingDraftBoxProvider = Provider<Box<ListingDraft>>((ref) {
  return Hive.box<ListingDraft>('listing_draft');
});

final listingDraftControllerProvider =
    StateNotifierProvider<ListingDraftController, ListingDraft?>((ref) {
  return ListingDraftController(ref.watch(listingDraftBoxProvider));
});
