import 'package:flutter_test/flutter_test.dart';
import 'package:hive_test/hive_test.dart';
import 'package:hive/hive.dart';
import 'package:carpool_mobile/features/listing/domain/listing_draft.dart';

void main() {
  setUp(() async {
    await setUpTestHive();
    if (!Hive.isAdapterRegistered(1)) {
      Hive.registerAdapter(ListingDraftAdapter());
    }
  });

  tearDown(() async {
    await tearDownTestHive();
  });

  test('empty draft round-trip', () async {
    final box = await Hive.openBox<ListingDraft>('listing_draft');
    final draft = ListingDraft.empty()
      ..currentStep = 'basics'
      ..updatedAt = DateTime.utc(2026, 5, 25, 10);
    await box.put('current', draft);
    final read = box.get('current')!;
    expect(read.currentStep, 'basics');
    expect(read.updatedAt, DateTime.utc(2026, 5, 25, 10));
    expect(read.make, isNull);
    expect(read.equipment, isEmpty);
    expect(read.photoUrls, isEmpty);
    expect(read.blockedDates, isEmpty);
    expect(read.kmIncludedPerDay, 200);
    expect(read.smokingForbidden, isTrue);
    expect(read.petsForbidden, isFalse);
  });

  test('fully populated draft round-trip', () async {
    final box = await Hive.openBox<ListingDraft>('listing_draft');
    final draft = ListingDraft.empty()
      ..make = 'Toyota'
      ..model = 'RAV4'
      ..year = 2018
      ..plateNumber = 'DK-1234-AA'
      ..mileageKm = 120000
      ..fuelType = 'essence'
      ..transmission = 'manual'
      ..seats = 5
      ..acAvailable = true
      ..equipment = ['gps', 'bluetooth']
      ..kmIncludedPerDay = 250
      ..extraKmPriceFcfa = 100
      ..smokingForbidden = false
      ..petsForbidden = true
      ..dailyPriceFcfa = 25000
      ..withDriverAvailable = true
      ..driverDailyPriceFcfa = 10000
      ..pickupAddress = 'Plateau, Dakar'
      ..deliveryRadiusKm = 10
      ..photoUrls = {'front': 'https://x/front', 'rear': 'https://x/rear'}
      ..blockedDates = ['2026-06-01', '2026-06-02']
      ..currentStep = 'review'
      ..updatedAt = DateTime.utc(2026, 5, 25, 11);
    await box.put('current', draft);
    final read = box.get('current')!;
    expect(read.make, 'Toyota');
    expect(read.equipment, ['gps', 'bluetooth']);
    expect(read.photoUrls, {'front': 'https://x/front', 'rear': 'https://x/rear'});
    expect(read.blockedDates, ['2026-06-01', '2026-06-02']);
    expect(read.driverDailyPriceFcfa, 10000);
    expect(read.currentStep, 'review');
  });
}
