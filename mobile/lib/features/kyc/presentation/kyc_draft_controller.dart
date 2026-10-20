import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/kyc_local_store.dart';
import '../data/kyc_photo_capture.dart';
import '../domain/kyc_document.dart';
import '../domain/kyc_draft.dart';
import '../domain/kyc_fields.dart';

/// Every change is written to Hive at once: the user can quit, lose the
/// network or the app can crash without losing photos or typed values.
class KycDraftController extends Notifier<KycDraft> {
  static const permissionMessage =
      'Autorisez l’accès à l’appareil photo et aux photos dans les réglages de votre téléphone.';

  KycPhotoCapture get _capture => ref.read(kycPhotoCaptureProvider);

  @override
  KycDraft build() {
    final userId = ref.watch(currentUserIdProvider);
    return userId == null ? KycDraft.empty : ref.read(kycLocalStoreProvider).readDraft(userId);
  }

  /// Null on success or cancel.
  Future<AppFailure?> capture(KycDocumentType type, DocumentSide side, CaptureSource source) async {
    final String? path;
    try {
      path = await _capture.capture(source, selfie: type == KycDocumentType.selfie);
    } on PlatformException {
      return const AppFailure(code: 'PERMISSION_DENIED', message: permissionMessage);
    }
    if (path == null || !ref.mounted) return null;
    final previous = state.of(type).images[side];
    await _save(state.withImage(type, side, path));
    if (previous != null && previous != path) await _capture.delete(previous);
    return null;
  }

  Future<void> saveFields(KycDocumentType type, Map<String, String> fields) =>
      _save(state.withFields(type, fields));

  Future<void> chooseIdentityKind(IdentityDocumentKind kind) async {
    const type = KycDocumentType.identity;
    final identity = state.of(type);
    var draft = state.withFields(type, {...identity.fields, KycFields.kind: kind.apiName});
    final back = identity.images[DocumentSide.back];
    if (!kind.needsBack && back != null) {
      draft = draft.withoutImage(type, DocumentSide.back);
      await _capture.delete(back);
    }
    await _save(draft);
  }

  Future<void> discard(KycDocumentType type) async {
    final paths = state.of(type).images.values.toList();
    await _save(state.without(type));
    for (final path in paths) {
      await _capture.delete(path);
    }
  }

  Future<void> _save(KycDraft draft) async {
    state = draft;
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) await ref.read(kycLocalStoreProvider).writeDraft(userId, draft);
  }
}

final kycDraftProvider = NotifierProvider<KycDraftController, KycDraft>(KycDraftController.new);
