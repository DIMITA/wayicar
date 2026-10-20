import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../data/kyc_image_processor.dart';
import '../data/kyc_providers.dart';
import '../domain/kyc_document.dart';
import '../domain/kyc_draft.dart';
import '../domain/kyc_fields.dart';
import '../domain/kyc_repository.dart';
import 'kyc_controller.dart';
import 'kyc_draft_controller.dart';
import 'kyc_requirements_controller.dart';

enum UploadPhase { idle, preparing, sending }

@immutable
class KycUploadState {
  const KycUploadState({this.phase = UploadPhase.idle, this.progress = 0, this.failure});

  final UploadPhase phase;

  /// Fraction of the photos sent, from 0 to 1.
  final double progress;
  final AppFailure? failure;

  bool get isBusy => phase != UploadPhase.idle;
}

/// Sends one document of the draft: checks it, compresses the photos, uploads
/// them with progress. The draft is cleared only once the API accepts it.
class KycUploadController extends Notifier<KycUploadState> {
  static const unreadablePhoto = 'Une photo est introuvable ou illisible. Reprenez-la puis réessayez.';

  @override
  KycUploadState build() => const KycUploadState();

  Future<bool> upload(KycDocumentType type) async {
    if (state.isBusy) return false;
    final document = ref.read(kycDraftProvider).of(type);
    final fields = normalizeFields(document.fields);
    final invalid = _check(type, document, fields);
    if (invalid != null) return _fail(invalid);

    state = const KycUploadState(phase: UploadPhase.preparing);
    final files = await _prepare(document.images);
    if (!ref.mounted) return false;
    if (files == null) return _fail(unreadablePhoto);

    state = const KycUploadState(phase: UploadPhase.sending);
    final result = await _send(type, fields, files);
    if (!ref.mounted) return false;
    switch (result) {
      case Success():
        await ref.read(kycDraftProvider.notifier).discard(type);
        unawaited(ref.read(kycControllerProvider.notifier).refresh());
        if (ref.mounted) state = const KycUploadState();
        return true;
      case Failure(:final failure):
        state = KycUploadState(failure: failure);
        // A refusal can come with a new status or a lock: show it on the hub.
        if (!failure.isNetwork) unawaited(ref.read(kycControllerProvider.notifier).refresh());
        return false;
    }
  }

  void clearFailure() => state = const KycUploadState();

  String? _check(KycDocumentType type, DocumentDraft document, Map<String, String> fields) {
    final kind = IdentityDocumentKind.fromApi(fields[KycFields.kind]);
    for (final side in sidesFor(type, kind: kind)) {
      if (!document.images.containsKey(side)) return _missingSideMessage(side);
    }
    final today = dateOnly(ref.read(clockProvider)());
    final errors = switch (type) {
      KycDocumentType.identity => validateIdentityFields(fields, today: today),
      KycDocumentType.drivingLicence => validateLicenceFields(
        fields,
        today: today,
        acceptedCategories: ref.read(currentKycRequirementsProvider).acceptedLicenceCategories,
      ),
      KycDocumentType.selfie => const <String, String>{},
    };
    return errors.values.firstOrNull;
  }

  Future<Map<DocumentSide, UploadFile>?> _prepare(Map<DocumentSide, String> images) async {
    final processor = ref.read(kycImageProcessorProvider);
    final files = <DocumentSide, UploadFile>{};
    for (final MapEntry(key: side, value: path) in images.entries) {
      final file = await processor.prepare(path);
      if (file == null) return null;
      files[side] = file;
    }
    return files;
  }

  Future<Result<KycDocument>> _send(
    KycDocumentType type,
    Map<String, String> fields,
    Map<DocumentSide, UploadFile> files,
  ) {
    final repository = ref.read(kycRepositoryProvider);
    final front = files[DocumentSide.front]!;
    final back = files[DocumentSide.back];
    return switch (type) {
      KycDocumentType.identity => repository.uploadIdentity(
          fields: fields,
          front: front,
          back: back,
          onProgress: _onProgress,
        ),
      KycDocumentType.drivingLicence => repository.uploadDrivingLicence(
          fields: fields,
          front: front,
          back: back!,
          onProgress: _onProgress,
        ),
      KycDocumentType.selfie => repository.uploadSelfie(front, onProgress: _onProgress),
    };
  }

  void _onProgress(double fraction) {
    if (ref.mounted) state = KycUploadState(phase: UploadPhase.sending, progress: fraction.clamp(0, 1));
  }

  bool _fail(String message) {
    state = KycUploadState(failure: AppFailure(code: 'VALIDATION_FAILED', message: message));
    return false;
  }

  static String _missingSideMessage(DocumentSide side) => switch (side) {
        DocumentSide.front => 'Ajoutez la photo du recto de votre document.',
        DocumentSide.back => 'Ajoutez la photo du verso de votre document.',
      };
}

final kycUploadProvider =
    NotifierProvider.autoDispose<KycUploadController, KycUploadState>(KycUploadController.new);
