import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/idempotency.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/media/photo_capture.dart';
import '../../../shared/state/current_user_id.dart';
import '../../../shared/state/offline_guard.dart';
import '../../bookings/presentation/booking_detail_controller.dart';
import '../../vehicles/domain/field_errors.dart';
import '../data/inspection_local_store.dart';
import '../data/inspections_providers.dart';
import '../domain/inspection.dart';
import '../domain/inspections_repository.dart';

typedef InspectionKey = ({String bookingId, InspectionPhase phase});

@immutable
class InspectionState {
  const InspectionState({
    this.inspection,
    this.requiredZones = const [],
    this.accessoryCatalog = const [],
    this.loading = true,
    this.loadFailure,
    this.queue = const [],
    this.uploading = false,
    this.progress = 0,
    this.failure,
  });

  final Inspection? inspection;
  final List<InspectionZone> requiredZones;
  final List<String> accessoryCatalog;
  final bool loading;

  /// Why the inspection could not be opened (not yet the time, contract to
  /// sign, booking not started…).
  final AppFailure? loadFailure;

  /// Photos taken on the phone, not yet accepted by the API.
  final List<PendingInspectionPhoto> queue;
  final bool uploading;
  final double progress;

  /// Last failure of an upload or an action, ready to display.
  final AppFailure? failure;

  /// Required zones with a sent photo or one waiting to be sent.
  int get coveredZones {
    final sent = inspection?.photosByZone.keys.toSet() ?? const <InspectionZone>{};
    final queued = queue.map((photo) => photo.zone).toSet();
    return requiredZones.where((zone) => sent.contains(zone) || queued.contains(zone)).length;
  }

  InspectionState copyWith({
    Inspection? inspection,
    List<InspectionZone>? requiredZones,
    List<String>? accessoryCatalog,
    bool? loading,
    AppFailure? Function()? loadFailure,
    List<PendingInspectionPhoto>? queue,
    bool? uploading,
    double? progress,
    AppFailure? Function()? failure,
  }) =>
      InspectionState(
        inspection: inspection ?? this.inspection,
        requiredZones: requiredZones ?? this.requiredZones,
        accessoryCatalog: accessoryCatalog ?? this.accessoryCatalog,
        loading: loading ?? this.loading,
        loadFailure: loadFailure == null ? this.loadFailure : loadFailure(),
        queue: queue ?? this.queue,
        uploading: uploading ?? this.uploading,
        progress: progress ?? this.progress,
        failure: failure == null ? this.failure : failure(),
      );
}

/// One inspection (MFC-08A, MFC-08B). Photos are queued on the phone and
/// sent one by one, so a network cut never loses them (D-057). Readings,
/// damages and signatures need the network: the API time-stamps them.
class InspectionController extends Notifier<InspectionState> {
  InspectionController(this.key);

  final InspectionKey key;

  static const permissionMessage =
      'Autorisez l’accès à l’appareil photo dans les réglages de votre téléphone.';
  static const unreadablePhoto = 'Une photo est introuvable ou illisible. Reprenez-la.';

  /// The API refused because the inspection changed meanwhile: re-read it.
  static const _staleCodes = {'INSPECTION_VERSION_CHANGED', 'INSPECTION_INCOMPLETE', 'INSPECTION_LOCKED'};

  Future<void>? _draining;

  InspectionsRepository get _repository => ref.read(inspectionsRepositoryProvider);

  String get _bookingId => key.bookingId;

  InspectionPhase get _phase => key.phase;

  @override
  InspectionState build() {
    final userId = ref.watch(currentUserIdProvider);
    return InspectionState(
      queue: userId == null ? const [] : ref.read(inspectionLocalStoreProvider).readQueue(userId, _bookingId, _phase),
    );
  }

  /// Reads the inspection, opening it when nobody has yet.
  Future<void> load() async {
    state = state.copyWith(loading: true, loadFailure: () => null);
    final overview = await _repository.overview(_bookingId);
    if (!ref.mounted) return;
    switch (overview) {
      case Failure(:final failure):
        state = state.copyWith(loading: false, loadFailure: () => failure);
        return;
      case Success(:final value):
        state = state.copyWith(requiredZones: value.requiredZones, accessoryCatalog: value.accessoryCatalog);
        final existing = value.of(_phase);
        if (existing != null) {
          state = state.copyWith(inspection: existing, loading: false);
        } else {
          await _open();
        }
    }
    if (ref.mounted && state.queue.isNotEmpty) unawaited(uploadQueue());
  }

  Future<void> _open() async {
    final result = await _repository.open(_bookingId, _phase);
    if (!ref.mounted) return;
    state = switch (result) {
      Success(:final value) => state.copyWith(inspection: value, loading: false),
      Failure(:final failure) => state.copyWith(loading: false, loadFailure: () => failure),
    };
  }

  Future<void> refresh() async {
    final overview = await _repository.overview(_bookingId);
    if (!ref.mounted) return;
    if (overview case Success(:final value)) {
      if (value.of(_phase) case final inspection?) state = state.copyWith(inspection: inspection);
    }
  }

  /// Opens the camera for [zone]; the photo leaves as soon as the network
  /// allows. Null when the photo is queued or the camera was closed.
  Future<AppFailure?> capture(InspectionZone zone) async {
    final String? path;
    try {
      path = await ref.read(inspectionPhotoCaptureProvider).capture(CaptureSource.camera);
    } on PlatformException {
      return const AppFailure(code: 'PERMISSION_DENIED', message: permissionMessage);
    }
    if (path == null || !ref.mounted) return null;
    final position = await ref.read(capturePositionProvider)();
    if (!ref.mounted) return null;
    _saveQueue([
      ...state.queue,
      PendingInspectionPhoto(
        path: path,
        zone: zone,
        capturedAt: ref.read(clockProvider)(),
        idempotencyKey: newIdempotencyKey(),
        position: position,
      ),
    ]);
    unawaited(uploadQueue());
    return null;
  }

  /// A close-up for a damage, sent at once: declaring needs the network.
  /// Success(null) when the camera was closed.
  Future<Result<InspectionMedia?>> captureForDamage(InspectionZone zone) async {
    if (offlineGuard(ref) case final offline?) return Failure(offline);
    final capture = ref.read(inspectionPhotoCaptureProvider);
    final String? path;
    try {
      path = await capture.capture(CaptureSource.camera);
    } on PlatformException {
      return const Failure(AppFailure(code: 'PERMISSION_DENIED', message: permissionMessage));
    }
    if (path == null) return const Success(null);
    final file = await ref.read(inspectionPhotoProcessorProvider).prepare(path);
    if (file == null) return Failure(validationFailure(unreadablePhoto));
    final photo = PendingInspectionPhoto(
      path: path,
      zone: zone,
      capturedAt: ref.read(clockProvider)(),
      idempotencyKey: newIdempotencyKey(),
      position: await ref.read(capturePositionProvider)(),
    );
    final result = await _repository.uploadPhoto(_bookingId, _phase, photo, file, onProgress: _onProgress);
    await capture.delete(path);
    if (ref.mounted && result is Success<InspectionMedia>) await refresh();
    return result;
  }

  /// Sends the queued photos one by one. Concurrent calls share the run.
  Future<void> uploadQueue() => _draining ??= _drain().whenComplete(() => _draining = null);

  Future<void> discard(PendingInspectionPhoto photo) async {
    _saveQueue(state.queue.where((item) => item.path != photo.path).toList());
    await ref.read(inspectionPhotoCaptureProvider).delete(photo.path);
  }

  Future<void> _drain() async {
    state = state.copyWith(uploading: true, progress: 0, failure: () => null);
    while (ref.mounted && state.queue.isNotEmpty) {
      final item = state.queue.first;
      final file = await ref.read(inspectionPhotoProcessorProvider).prepare(item.path);
      if (!ref.mounted) return;
      if (file == null) {
        await _drop(item, validationFailure(unreadablePhoto));
        continue;
      }
      final result = await _repository.uploadPhoto(_bookingId, _phase, item, file, onProgress: _onProgress);
      if (!ref.mounted) return;
      switch (result) {
        case Success():
          // Re-read first: the photo goes from « waiting » to « sent » with no
          // empty slot in between, and signing uses the version that holds it.
          await refresh();
          if (!ref.mounted) return;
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
  }

  Future<void> _drop(PendingInspectionPhoto item, AppFailure? failure) async {
    _saveQueue(state.queue.where((queued) => queued.path != item.path).toList());
    if (failure != null) state = state.copyWith(failure: () => failure);
    await ref.read(inspectionPhotoCaptureProvider).delete(item.path);
  }

  void _onProgress(double fraction) {
    if (ref.mounted) state = state.copyWith(progress: fraction.clamp(0, 1));
  }

  Future<AppFailure?> saveReadings(ReadingsUpdate update) =>
      _apply(() => _repository.saveReadings(_bookingId, _phase, update));

  Future<AppFailure?> declareDamage(DamageDraft draft) => _change(() => _repository.declareDamage(_bookingId, _phase, draft));

  Future<AppFailure?> removeMedia(String mediaId) => _change(() => _repository.deleteMedia(_bookingId, _phase, mediaId));

  Future<AppFailure?> withdrawDamage(String damageId) =>
      _change(() => _repository.withdrawDamage(_bookingId, _phase, damageId));

  /// Validates the version on screen. The second validation starts or ends
  /// the rental: the booking is re-read.
  Future<AppFailure?> sign() async {
    final inspection = state.inspection;
    if (inspection == null) return null;
    final position = await ref.read(capturePositionProvider)();
    final failure = await _apply(
      () => _repository.sign(_bookingId, _phase, version: inspection.version, position: position),
    );
    if (!ref.mounted) return failure;
    if (failure == null && state.inspection!.status.locked) ref.invalidate(bookingDetailProvider(_bookingId));
    return failure;
  }

  Future<AppFailure?> refuse(String reason) => _apply(() => _repository.refuse(_bookingId, _phase, reason));

  Future<AppFailure?> _apply(Future<Result<Inspection>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = state.copyWith(inspection: value, failure: () => null);
        return null;
      case Failure(:final failure):
        if (_staleCodes.contains(failure.code)) await refresh();
        return failure;
    }
  }

  Future<AppFailure?> _change<T>(Future<Result<T>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (!ref.mounted) return null;
    await refresh();
    return switch (result) {
      Success() => null,
      Failure(:final failure) => failure,
    };
  }

  void _saveQueue(List<PendingInspectionPhoto> queue) {
    state = state.copyWith(queue: queue);
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) unawaited(ref.read(inspectionLocalStoreProvider).writeQueue(userId, _bookingId, _phase, queue));
  }
}

final inspectionProvider =
    NotifierProvider.family<InspectionController, InspectionState, InspectionKey>(InspectionController.new);
