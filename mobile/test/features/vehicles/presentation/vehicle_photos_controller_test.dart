import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_drafts.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_photos_controller.dart';
import 'package:wayicar/shared/media/photo_capture.dart';

import '../../../helpers/test_container.dart';
import '../vehicle_fakes.dart';
import '../vehicle_fixtures.dart';

List<VehiclePhoto> photos(int count, {String status = 'PENDING'}) => [
      for (var i = 0; i < count; i++) VehiclePhoto.fromJson(photoJson(id: 'p$i', position: i, status: status)),
    ];

void main() {
  setUpAll(registerVehicleFallbacks);

  late MockVehicleRepository repository;
  late InMemoryVehicleLocalStore store;
  late FakeKycPhotoCapture capture;
  late FakeKycImageProcessor processor;
  late ProviderContainer container;

  setUp(() {
    repository = MockVehicleRepository();
    store = InMemoryVehicleLocalStore();
    capture = FakeKycPhotoCapture();
    processor = FakeKycImageProcessor();
    when(() => repository.fetchPhotos('v1')).thenAnswer((_) async => Success(photos(2)));
    when(() => repository.uploadPhoto('v1', any(), angle: any(named: 'angle'), onProgress: any(named: 'onProgress')))
        .thenAnswer((_) async => Success(photos(3)));
    container = makeContainer(
      signedIn: true,
      overrides: vehicleOverrides(repository: repository, store: store, capture: capture, processor: processor),
    );
  });

  VehiclePhotosController controller() => container.read(vehiclePhotosProvider('v1').notifier);
  PhotosState state() => container.read(vehiclePhotosProvider('v1'));

  Future<void> loaded() async {
    container.read(vehiclePhotosProvider('v1'));
    await controller().load();
  }

  test('loads the photos of the listing', () async {
    await loaded();

    expect(state().photos, hasLength(2));
    expect(state().loaded, isTrue);
  });

  test('takes a photo for an angle, compresses it and sends it', () async {
    await loaded();

    expect(await controller().add(CaptureSource.camera, angle: PhotoAngle.rear, maxPhotos: 20), isNull);
    await controller().uploadQueue();

    expect(processor.prepared, ['/photos/photo_0.jpg']);
    verify(() => repository.uploadPhoto('v1', any(), angle: PhotoAngle.rear, onProgress: any(named: 'onProgress'))).called(1);
    expect(state().photos, hasLength(3));
    expect(state().queue, isEmpty);
    expect(capture.deleted, ['/photos/photo_0.jpg']);
    expect(store.photoQueues['$vehicleUserId:v1'], isEmpty);
  });

  test('picks several photos at once within the remaining room', () async {
    await loaded();
    capture.next.addAll(['/a.jpg', '/b.jpg', '/c.jpg']);

    await controller().add(CaptureSource.gallery, maxPhotos: 4);

    expect(capture.calls.single.source, CaptureSource.gallery);
    expect(state().queue.map((p) => p.path), ['/a.jpg', '/b.jpg'], reason: '2 photos online, 4 maximum');
  });

  test('refuses beyond the maximum', () async {
    await loaded();

    final failure = await controller().add(CaptureSource.camera, maxPhotos: 2);

    expect(failure!.message, 'Vous avez atteint le nombre maximum de photos (2).');
    expect(capture.calls, isEmpty);
  });

  test('offline, keeps the photo in the queue for later', () async {
    when(() => repository.uploadPhoto('v1', any(), angle: any(named: 'angle'), onProgress: any(named: 'onProgress')))
        .thenAnswer((_) async => const Failure(offlineFailure));
    await loaded();

    await controller().add(CaptureSource.camera, maxPhotos: 20);
    await controller().uploadQueue();

    expect(state().queue, hasLength(1));
    expect(state().failure, offlineFailure);
    expect(store.photoQueues['$vehicleUserId:v1'], hasLength(1));
    expect(capture.deleted, isEmpty);
  });

  test('a photo refused by the API leaves the queue with its message', () async {
    when(() => repository.uploadPhoto('v1', any(), angle: any(named: 'angle'), onProgress: any(named: 'onProgress')))
        .thenAnswer((_) async => Failure(apiFailure('PHOTO_DUPLICATE', 'Cette photo figure déjà dans l’annonce.')));
    await loaded();

    await controller().add(CaptureSource.camera, maxPhotos: 20);
    await controller().uploadQueue();

    expect(state().queue, isEmpty);
    expect(state().failure!.message, 'Cette photo figure déjà dans l’annonce.');
  });

  test('resumes a queue left by a previous session', () async {
    store.photoQueues['$vehicleUserId:v1'] = const [PendingPhoto(path: '/old.jpg')];

    await loaded();
    await Future<void>.delayed(Duration.zero);

    expect(processor.prepared, ['/old.jpg']);
  });

  test('explains how to allow the camera', () async {
    capture.error = PlatformException(code: 'camera_access_denied');
    await loaded();

    final failure = await controller().add(CaptureSource.camera, maxPhotos: 20);

    expect(failure!.message, VehiclePhotosController.permissionMessage);
  });

  test('reorders the photos, the first one being the main photo', () async {
    when(() => repository.reorderPhotos('v1', ['p1', 'p0'])).thenAnswer((_) async => Success(photos(2)));
    await loaded();

    expect(await controller().move(1, 0), isNull);

    verify(() => repository.reorderPhotos('v1', ['p1', 'p0'])).called(1);
  });

  test('a refused reorder restores the previous order', () async {
    when(() => repository.reorderPhotos('v1', any()))
        .thenAnswer((_) async => Failure(apiFailure('VEHICLE_LOCKED', 'Figé.')));
    await loaded();

    expect((await controller().move(1, 0))!.code, 'VEHICLE_LOCKED');
    expect(state().photos.map((p) => p.id), ['p0', 'p1']);
  });

  test('sets the main photo and deletes one', () async {
    when(() => repository.setMainPhoto('v1', 'p1')).thenAnswer((_) async => Success(photos(2)));
    when(() => repository.deletePhoto('v1', 'p1')).thenAnswer((_) async => Success(photos(1)));
    await loaded();

    await controller().setMain('p1');
    await controller().remove('p1');

    verify(() => repository.setMainPhoto('v1', 'p1')).called(1);
    expect(state().photos, hasLength(1));
  });
}
