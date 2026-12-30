import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/inspections/domain/inspection.dart';
import 'package:wayicar/features/inspections/domain/inspections_repository.dart';
import 'package:wayicar/features/inspections/presentation/inspection_controller.dart';

import '../../../helpers/test_container.dart';
import '../../bookings/booking_fakes.dart';
import '../inspection_fakes.dart';
import '../inspection_fixtures.dart';

void main() {
  late MockInspectionsRepository repository;
  late InMemoryInspectionLocalStore store;
  late FakePhotoCapture capture;
  late MockBookingRepository bookings;

  const key = (bookingId: 'b1', phase: InspectionPhase.checkIn);

  setUpAll(() {
    registerInspectionFallbacks();
    registerBookingFallbacks();
  });

  setUp(() {
    repository = MockInspectionsRepository();
    store = InMemoryInspectionLocalStore();
    capture = FakePhotoCapture();
    bookings = MockBookingRepository();
    when(() => bookings.fetch(any())).thenAnswer((_) async => Success(sampleBooking(status: 'CONFIRMED')));
  });

  ProviderContainer container() => makeContainer(signedIn: true, overrides: [
        ...bookingOverrides(repository: bookings, store: InMemoryBookingLocalStore()),
        ...inspectionOverrides(repository: repository, store: store, capture: capture),
      ]);

  Future<InspectionState> loaded(ProviderContainer container) async {
    container.listen(inspectionProvider(key), (_, _) {});
    await container.read(inspectionProvider(key).notifier).load();
    return container.read(inspectionProvider(key));
  }

  test('opens the inspection when the other party has not yet', () async {
    when(() => repository.overview('b1')).thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson())));
    when(() => repository.open('b1', InspectionPhase.checkIn))
        .thenAnswer((_) async => Success(Inspection.fromJson(inspectionJson(photographed: const []))));
    final state = await loaded(container());
    expect(state.inspection!.media, isEmpty);
    expect(state.requiredZones.length, 8);
    verify(() => repository.open('b1', InspectionPhase.checkIn)).called(1);
  });

  test('a photo is queued, sent with its key, then the inspection is re-read', () async {
    when(() => repository.overview('b1'))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(checkIn: inspectionJson(photographed: const [])))));
    when(() => repository.uploadPhoto('b1', InspectionPhase.checkIn, any(), any(), onProgress: any(named: 'onProgress')))
        .thenAnswer((_) async => Success(InspectionMedia.fromJson(mediaJson())));
    final c = container();
    await loaded(c);
    when(() => repository.overview('b1'))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(checkIn: inspectionJson(photographed: const ['FRONT'])))));

    expect(await c.read(inspectionProvider(key).notifier).capture(InspectionZone.front), isNull);
    await c.read(inspectionProvider(key).notifier).uploadQueue();

    final sent = verify(() => repository.uploadPhoto('b1', InspectionPhase.checkIn, captureAny(), any(),
        onProgress: any(named: 'onProgress'))).captured.single as PendingInspectionPhoto;
    expect(sent.zone, InspectionZone.front);
    expect(sent.idempotencyKey, isNotEmpty);
    final state = c.read(inspectionProvider(key));
    expect(state.queue, isEmpty);
    expect(state.inspection!.photosByZone.keys, [InspectionZone.front]);
    expect(capture.deleted, ['/drafts/photo.jpg']);
  });

  test('a sent photo never leaves an empty slot, and uploading ends on the re-read version', () async {
    when(() => repository.overview('b1'))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(checkIn: inspectionJson(photographed: const [])))));
    when(() => repository.uploadPhoto('b1', InspectionPhase.checkIn, any(), any(), onProgress: any(named: 'onProgress')))
        .thenAnswer((_) async => Success(InspectionMedia.fromJson(mediaJson())));
    final c = container();
    await loaded(c);
    when(() => repository.overview('b1'))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(checkIn: inspectionJson(photographed: const ['FRONT'])))));
    final seen = <InspectionState>[];
    c.listen(inspectionProvider(key), (_, next) => seen.add(next));

    await c.read(inspectionProvider(key).notifier).capture(InspectionZone.front);
    await c.read(inspectionProvider(key).notifier).uploadQueue();

    bool onScreen(InspectionState s) =>
        s.queue.any((photo) => photo.zone == InspectionZone.front) ||
        s.inspection!.photosByZone.containsKey(InspectionZone.front);
    // An empty slot invites the user to take the photo again.
    expect(seen.where((s) => !onScreen(s)), isEmpty);
    // Signing as soon as uploads end must use the version that holds the photo.
    final ended = seen.skipWhile((s) => !s.uploading).firstWhere((s) => !s.uploading);
    expect(ended.inspection!.photosByZone.keys, [InspectionZone.front]);
  });

  test('a network cut keeps the photo on the phone, with the same key for later', () async {
    when(() => repository.overview('b1'))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(checkIn: inspectionJson(photographed: const [])))));
    when(() => repository.uploadPhoto('b1', InspectionPhase.checkIn, any(), any(), onProgress: any(named: 'onProgress')))
        .thenAnswer((_) async => const Failure(offlineFailure));
    final c = container();
    await loaded(c);
    await c.read(inspectionProvider(key).notifier).capture(InspectionZone.interior);
    await c.read(inspectionProvider(key).notifier).uploadQueue();

    final state = c.read(inspectionProvider(key));
    expect(state.queue.single.zone, InspectionZone.interior);
    expect(state.failure!.isNetwork, isTrue);
    expect(store.readQueue('u1', 'b1', InspectionPhase.checkIn).single.idempotencyKey, state.queue.single.idempotencyKey);
    expect(capture.deleted, isEmpty);
  });

  test('signs the version on screen; a stale version re-reads the inspection', () async {
    when(() => repository.overview('b1'))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(checkIn: inspectionJson(version: 5, canSign: true)))));
    when(() => repository.sign('b1', InspectionPhase.checkIn, version: 5, position: any(named: 'position'))).thenAnswer(
      (_) async => const Failure(AppFailure(code: 'INSPECTION_VERSION_CHANGED', message: 'Modifié entre-temps.', statusCode: 409)),
    );
    final c = container();
    await loaded(c);
    when(() => repository.overview('b1'))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(checkIn: inspectionJson(version: 6, canSign: true)))));

    final failure = await c.read(inspectionProvider(key).notifier).sign();
    expect(failure!.code, 'INSPECTION_VERSION_CHANGED');
    expect(c.read(inspectionProvider(key)).inspection!.version, 6);
  });

  test('saves the readings and shows the answer', () async {
    when(() => repository.overview('b1'))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overviewJson(checkIn: inspectionJson(fuelLevel: null)))));
    when(() => repository.saveReadings('b1', InspectionPhase.checkIn, any()))
        .thenAnswer((_) async => Success(Inspection.fromJson(inspectionJson(fuelLevel: 'HALF'))));
    final c = container();
    await loaded(c);
    await c.read(inspectionProvider(key).notifier).saveReadings(const ReadingsUpdate(fuelLevel: FuelLevel.half));
    expect(c.read(inspectionProvider(key)).inspection!.fuelLevel, FuelLevel.half);
  });
}
