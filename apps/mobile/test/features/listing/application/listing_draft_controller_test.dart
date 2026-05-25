import 'package:flutter_test/flutter_test.dart';
import 'package:hive_test/hive_test.dart';
import 'package:hive/hive.dart';
import 'package:carpool_mobile/features/listing/application/listing_draft_controller.dart';
import 'package:carpool_mobile/features/listing/domain/listing_draft.dart';

void main() {
  late Box<ListingDraft> box;

  setUp(() async {
    await setUpTestHive();
    if (!Hive.isAdapterRegistered(1)) Hive.registerAdapter(ListingDraftAdapter());
    box = await Hive.openBox<ListingDraft>('listing_draft');
  });

  tearDown(() async {
    await tearDownTestHive();
  });

  test('initial state is null when box is empty', () {
    final controller = ListingDraftController(box);
    expect(controller.state, isNull);
  });

  test('updateBasics creates a draft, persists it, advances to specs', () async {
    final controller = ListingDraftController(box);
    await controller.updateBasics(
      make: 'Toyota', model: 'RAV4', year: 2018, plateNumber: 'DK-1234-AA', mileageKm: 120000,
    );
    expect(controller.state, isNotNull);
    expect(controller.state!.make, 'Toyota');
    expect(controller.state!.currentStep, 'specs');
    final fromBox = box.get('current')!;
    expect(fromBox.make, 'Toyota');
  });

  test('addPhoto appends to photoUrls map', () async {
    final controller = ListingDraftController(box);
    await controller.updateBasics(make: 'T', model: 'M', year: 2020, plateNumber: 'P', mileageKm: 10);
    await controller.addPhoto('front', 'https://x/front.jpg');
    await controller.addPhoto('rear', 'https://x/rear.jpg');
    expect(controller.state!.photoUrls, {'front': 'https://x/front.jpg', 'rear': 'https://x/rear.jpg'});
  });

  test('clear() empties state and box', () async {
    final controller = ListingDraftController(box);
    await controller.updateBasics(make: 'T', model: 'M', year: 2020, plateNumber: 'P', mileageKm: 10);
    await controller.clear();
    expect(controller.state, isNull);
    expect(box.get('current'), isNull);
  });
}
