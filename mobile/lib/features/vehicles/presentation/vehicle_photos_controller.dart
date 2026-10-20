import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../shared/media/photo_capture.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/vehicle_local_store.dart';
import '../data/vehicle_providers.dart';
import '../domain/field_errors.dart';
import '../domain/vehicle.dart';
import '../domain/vehicle_codes.dart';
import '../domain/vehicle_drafts.dart';
import '../domain/vehicle_repository.dart';
import 'vehicle_controller.dart';

@immutable
class PhotosState {
  const PhotosState({
    this.photos = const [],
    this.loaded = false,
    this.queue = const [],
    this.uploading = false,
    this.progress = 0,
    this.failure,
  });

  /// Server photos, in display order (the first is the main photo).
  final List<VehiclePhoto> photos;
  final bool loaded;

  /// Taken on the phone, not yet accepted by the API.
  final List<PendingPhoto> queue;
  final bool uploading;

  /// Fraction of the photo being sent.
  final double progress;
  final AppFailure? failure;

  /// Counted for the minimum and reorderable.
  List<VehiclePhoto> get counted => photos.where((photo) => photo.status.counts).toList();

  List<VehiclePhoto> get rejected => photos.where((photo) => photo.status == PhotoStatus.rejected).toList();

  PhotosState copyWith({
    List<VehiclePhoto>? photos,
    bool? loaded,
    List<PendingPhoto>? queue,
    bool? uploading,
    double? progress,
    AppFailure? Function()? failure,
  }) =>
      PhotosState(
        photos: photos ?? this.photos,
        loaded: loaded ?? this.loaded,
        queue: queue ?? this.queue,
        uploading: uploading ?? this.uploading,
        progress: progress ?? this.progress,
        failure: failure == null ? this.failure : failure(),
      );
}

/// Photos of a listing (MFC-03C): taken or picked on the phone, queued in
/// Hive, compressed off the UI thread, then sent one by one with progress.
/// A network cut keeps the queue; it resumes at the next opening.
class VehiclePhotosController extends Notifier<PhotosState> {
  VehiclePhotosController(this.vehicleId);

  final String vehicleId;

  static const permissionMessage =
      'Autorisez l’accès à l’appareil photo et aux photos dans les réglages de votre téléphone.';
  static const unreadablePhoto = 'Une photo est introuvable ou illisible. Reprenez-la.';

  Future<void>? _draining;

  VehicleRepository get _repository => ref.read(vehicleRepositoryProvider);

  PhotoCapture get _capture => ref.read(vehiclePhotoCaptureProvider);

  @override
  PhotosState build() {
    final userId = ref.watch(currentUserIdProvider);
    final store = ref.read(vehicleLocalStoreProvider);
    final cached = userId == null ? null : store.readVehicle(userId, vehicleId);
    unawaited(Future.microtask(load));
    return PhotosState(
      photos: cached?.photos ?? const [],
      queue: userId == null ? const [] : store.readPhotoQueue(userId, vehicleId),
    );
  }

  Future<void> load() async {
    final result = await _repository.fetchPhotos(vehicleId);
    if (!ref.mounted) return;
    if (result case Success(:final value)) state = state.copyWith(photos: value, loaded: true);
    if (state.queue.isNotEmpty) unawaited(uploadQueue());
  }

  /// Opens the camera (one photo for [angle]) or the gallery (several at
  /// once, within the room left under [maxPhotos]).
  Future<AppFailure?> add(CaptureSource source, {PhotoAngle? angle, required int maxPhotos}) async {
    final room = maxPhotos - state.counted.length - state.queue.length;
    if (room <= 0) return validationFailure('Vous avez atteint le nombre maximum de photos ($maxPhotos).');
    final List<String> paths;
    try {
      paths = source == CaptureSource.camera
          ? [?await _capture.capture(CaptureSource.camera)]
          : await _capture.captureMany(limit: room);
    } on PlatformException {
      return const AppFailure(code: 'PERMISSION_DENIED', message: permissionMessage);
    }
    if (paths.isEmpty || !ref.mounted) return null;
    _saveQueue([
      ...state.queue,
      for (final path in paths.take(room)) PendingPhoto(path: path, angle: paths.length == 1 ? angle : null),
    ]);
    unawaited(uploadQueue());
    return null;
  }

  /// Sends the queued photos one by one. Concurrent calls share the run.
  Future<void> uploadQueue() => _draining ??= _drain().whenComplete(() => _draining = null);

  Future<void> discard(PendingPhoto photo) async {
    _saveQueue(state.queue.where((item) => item.path != photo.path).toList());
    await _capture.delete(photo.path);
  }

  /// Moves a counted photo; position 0 is the main photo.
  Future<AppFailure?> move(int from, int to) async {
    final previous = state.photos;
    final ordered = [...state.counted];
    final moved = ordered.removeAt(from);
    ordered.insert(to.clamp(0, ordered.length), moved);
    state = state.copyWith(photos: [...ordered, ...state.rejected], failure: () => null);
    final failure = await _applyPhotos(_repository.reorderPhotos(vehicleId, [for (final photo in ordered) photo.id]));
    if (failure != null && ref.mounted) state = state.copyWith(photos: previous);
    return failure;
  }

  Future<AppFailure?> setMain(String photoId) => _applyPhotos(_repository.setMainPhoto(vehicleId, photoId));

  Future<AppFailure?> remove(String photoId) => _applyPhotos(_repository.deletePhoto(vehicleId, photoId));

  Future<void> _drain() async {
    state = state.copyWith(uploading: true, progress: 0, failure: () => null);
    var sent = false;
    while (ref.mounted && state.queue.isNotEmpty) {
      final item = state.queue.first;
      final file = await ref.read(vehiclePhotoProcessorProvider).prepare(item.path);
      if (!ref.mounted) return;
      if (file == null) {
        await _drop(item, validationFailure(unreadablePhoto));
        continue;
      }
      final result = await _repository.uploadPhoto(vehicleId, file, angle: item.angle, onProgress: _onProgress);
      if (!ref.mounted) return;
      switch (result) {
        case Success(:final value):
          sent = true;
          state = state.copyWith(photos: value);
          await _drop(item, null);
        case Failure(:final failure) when failure.isNetwork:
          state = state.copyWith(uploading: false, failure: () => failure);
          return;
        case Failure(:final failure):
          await _drop(item, failure);
      }
    }
    if (!ref.mounted) return;
    state = state.copyWith(uploading: false, progress: 0);
    if (sent) refreshVehicleIfShown(ref, vehicleId);
  }

  Future<void> _drop(PendingPhoto item, AppFailure? failure) async {
    _saveQueue(state.queue.where((queued) => queued.path != item.path).toList());
    if (failure != null) state = state.copyWith(failure: () => failure);
    await _capture.delete(item.path);
  }

  void _onProgress(double fraction) {
    if (ref.mounted) state = state.copyWith(progress: fraction.clamp(0, 1));
  }

  Future<AppFailure?> _applyPhotos(Future<Result<List<VehiclePhoto>>> call) async {
    final result = await call;
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = state.copyWith(photos: value, failure: () => null);
        refreshVehicleIfShown(ref, vehicleId);
        return null;
      case Failure(:final failure):
        state = state.copyWith(failure: () => failure);
        return failure;
    }
  }

  void _saveQueue(List<PendingPhoto> queue) {
    state = state.copyWith(queue: queue);
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) unawaited(ref.read(vehicleLocalStoreProvider).writePhotoQueue(userId, vehicleId, queue));
  }
}

final vehiclePhotosProvider =
    NotifierProvider.family<VehiclePhotosController, PhotosState, String>(VehiclePhotosController.new);
