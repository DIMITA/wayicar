import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/media/photo_capture.dart';
import '../../../shared/state/current_user_id.dart';
import '../../kyc/domain/kyc_document.dart' show DocumentSide;
import '../../kyc/domain/kyc_draft.dart';
import '../../kyc/presentation/kyc_upload_controller.dart' show KycUploadState, UploadPhase;
import '../data/vehicle_local_store.dart';
import '../data/vehicle_providers.dart';
import '../domain/field_errors.dart';
import '../domain/vehicle_codes.dart';
import '../domain/vehicle_document_form.dart';
import '../domain/vehicle_records.dart';
import '../domain/vehicle_repository.dart';
import 'vehicle_catalog_controller.dart';
import 'vehicle_controller.dart';
import 'vehicle_photos_controller.dart';

@immutable
class DocumentsState {
  const DocumentsState({
    this.documents = const [],
    this.loaded = false,
    this.drafts = const {},
    this.upload = const KycUploadState(),
    this.failure,
  });

  /// Every version, newest first.
  final List<VehicleDocument> documents;
  final bool loaded;

  /// Documents being prepared on the phone (KYC draft format).
  final Map<VehicleDocumentType, DocumentDraft> drafts;

  /// Same progress model as the KYC uploads, shown by the same widget.
  final KycUploadState upload;

  /// Last failure of a list action (withdraw).
  final AppFailure? failure;

  /// The newest version still in force for [type].
  VehicleDocument? current(VehicleDocumentType type) => documents
      .where((document) => document.type == type && document.status != DocumentStatus.replaced)
      .firstOrNull;

  DocumentDraft draftOf(VehicleDocumentType type) => drafts[type] ?? DocumentDraft.empty;

  DocumentsState copyWith({
    List<VehicleDocument>? documents,
    bool? loaded,
    Map<VehicleDocumentType, DocumentDraft>? drafts,
    KycUploadState? upload,
    AppFailure? Function()? failure,
  }) =>
      DocumentsState(
        documents: documents ?? this.documents,
        loaded: loaded ?? this.loaded,
        drafts: drafts ?? this.drafts,
        upload: upload ?? this.upload,
        failure: failure == null ? this.failure : failure(),
      );
}

/// Vehicle documents (MFC-03B), built on the KYC pipeline: photos kept in a
/// Hive draft, compressed in an isolate, uploaded with retry and progress.
class VehicleDocumentsController extends Notifier<DocumentsState> {
  VehicleDocumentsController(this.vehicleId);

  final String vehicleId;

  VehicleRepository get _repository => ref.read(vehicleRepositoryProvider);

  @override
  DocumentsState build() {
    final userId = ref.watch(currentUserIdProvider);
    unawaited(Future.microtask(load));
    return DocumentsState(
      drafts: userId == null ? const {} : ref.read(vehicleLocalStoreProvider).readDocumentDrafts(userId, vehicleId),
    );
  }

  Future<AppFailure?> load() async {
    final result = await _repository.fetchDocuments(vehicleId);
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = state.copyWith(documents: value, loaded: true);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  /// Null on success or cancel.
  Future<AppFailure?> capture(VehicleDocumentType type, DocumentSide side, CaptureSource source) async {
    final capture = ref.read(vehiclePhotoCaptureProvider);
    final String? path;
    try {
      path = await capture.capture(source);
    } on PlatformException {
      return const AppFailure(code: 'PERMISSION_DENIED', message: VehiclePhotosController.permissionMessage);
    }
    if (path == null || !ref.mounted) return null;
    final draft = state.draftOf(type);
    final previous = draft.images[side];
    await _saveDraft(type, DocumentDraft(images: {...draft.images, side: path}, fields: draft.fields));
    if (previous != null && previous != path) await capture.delete(previous);
    return null;
  }

  Future<void> saveFields(VehicleDocumentType type, Map<String, String> fields) =>
      _saveDraft(type, DocumentDraft(images: state.draftOf(type).images, fields: Map.unmodifiable(fields)));

  Future<void> discardDraft(VehicleDocumentType type) async {
    final paths = state.draftOf(type).images.values.toList();
    await _saveDraft(type, DocumentDraft.empty);
    for (final path in paths) {
      await ref.read(vehiclePhotoCaptureProvider).delete(path);
    }
  }

  /// Checks, compresses and sends the draft of [type]. True once accepted.
  Future<bool> upload(VehicleDocumentType type) async {
    if (state.upload.isBusy) return false;
    final draft = state.draftOf(type);
    final invalid = _check(type, draft);
    if (invalid != null) return _fail(validationFailure(invalid));

    state = state.copyWith(upload: const KycUploadState(phase: UploadPhase.preparing));
    final processor = ref.read(vehicleDocumentProcessorProvider);
    final front = await processor.prepare(draft.images[DocumentSide.front]!);
    final backPath = draft.images[DocumentSide.back];
    final back = backPath == null ? null : await processor.prepare(backPath);
    if (!ref.mounted) return false;
    if (front == null || (backPath != null && back == null)) {
      return _fail(validationFailure('Une photo est introuvable ou illisible. Reprenez-la puis réessayez.'));
    }

    state = state.copyWith(upload: const KycUploadState(phase: UploadPhase.sending));
    final result = await _repository.uploadDocument(
      vehicleId,
      type: type,
      fields: normalizeDocumentFields(draft.fields),
      front: front,
      back: back,
      onProgress: _onProgress,
    );
    if (!ref.mounted) return false;
    switch (result) {
      case Success():
        await discardDraft(type);
        state = state.copyWith(upload: const KycUploadState());
        await load();
        refreshVehicleIfShown(ref, vehicleId);
        return true;
      case Failure(:final failure):
        return _fail(failure);
    }
  }

  /// Withdraws a version in review or refused.
  Future<AppFailure?> withdraw(String documentId) async {
    final result = await _repository.withdrawDocument(vehicleId, documentId);
    if (!ref.mounted) return null;
    if (result case Failure(:final failure)) {
      state = state.copyWith(failure: () => failure);
      return failure;
    }
    await load();
    refreshVehicleIfShown(ref, vehicleId);
    return null;
  }

  void clearFailure() => state = state.copyWith(upload: const KycUploadState(), failure: () => null);

  String? _check(VehicleDocumentType type, DocumentDraft draft) {
    if (!draft.images.containsKey(DocumentSide.front)) return 'Ajoutez la photo du document (recto).';
    final errors = validateDocumentFields(
      type,
      draft.fields,
      requiresExpiry: ref.read(catalogOrFallbackProvider).requiresExpiry(type),
      today: dateOnly(ref.read(clockProvider)()),
    );
    return errors.values.firstOrNull;
  }

  bool _fail(AppFailure failure) {
    state = state.copyWith(upload: KycUploadState(failure: failure));
    return false;
  }

  void _onProgress(double fraction) {
    if (ref.mounted) {
      state = state.copyWith(upload: KycUploadState(phase: UploadPhase.sending, progress: fraction.clamp(0, 1)));
    }
  }

  Future<void> _saveDraft(VehicleDocumentType type, DocumentDraft draft) async {
    final drafts = {...state.drafts};
    if (draft.isEmpty) {
      drafts.remove(type);
    } else {
      drafts[type] = draft;
    }
    state = state.copyWith(drafts: drafts);
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) await ref.read(vehicleLocalStoreProvider).writeDocumentDrafts(userId, vehicleId, drafts);
  }
}

final vehicleDocumentsProvider =
    NotifierProvider.family<VehicleDocumentsController, DocumentsState, String>(VehicleDocumentsController.new);
