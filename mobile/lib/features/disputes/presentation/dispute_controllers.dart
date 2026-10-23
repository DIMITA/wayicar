import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/idempotency.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/media/photo_capture.dart';
import '../../../shared/state/offline_guard.dart';
import '../../bookings/presentation/booking_detail_controller.dart';
import '../../inspections/presentation/inspection_controller.dart';
import '../../vehicles/domain/field_errors.dart';
import '../data/disputes_providers.dart';
import '../domain/dispute_models.dart';
import '../domain/disputes_repository.dart';

/// The cases of the user, or of one booking (ECR-16 « Sinistres & litiges »).
final myDisputesProvider = FutureProvider.autoDispose.family<List<DisputeSummary>, String?>((ref, bookingId) async {
  return switch (await ref.watch(disputesRepositoryProvider).mine(bookingId: bookingId)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});

/// One case (MFC-11B to 11D, party side). Messages and files keep their idempotency key until they
/// go through, so a retry on a weak network never sends twice.
class DisputeController extends AsyncNotifier<Dispute> {
  DisputeController(this.id);

  final String id;
  String? _messageKey;

  DisputesRepository get _repository => ref.read(disputesRepositoryProvider);

  @override
  Future<Dispute> build() async => switch (await _repository.detail(id)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };

  Future<void> refresh() async {
    final result = await _repository.detail(id);
    if (!ref.mounted) return;
    if (result case Success(:final value)) state = AsyncData(value);
  }

  Future<AppFailure?> accept() => _apply(() => _repository.accept(id));

  Future<AppFailure?> appeal(String reason) => _apply(() => _repository.appeal(id, reason));

  Future<AppFailure?> answerInfo(String body) => _apply(() => _repository.answerInfo(id, body));

  Future<AppFailure?> sendMessage(String body) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final key = _messageKey ??= newIdempotencyKey();
    final result = await _repository.sendMessage(id, body, idempotencyKey: key);
    if (result is Failure<void> && result.failure.isNetwork) return result.failure;
    _messageKey = null;
    if (result case Failure(:final failure)) return failure;
    await refresh();
    return null;
  }

  /// Photo of the vehicle, of a quote or of a conversation, sent at once. Null when sent or cancelled.
  Future<AppFailure?> addEvidence(EvidenceKind kind, CaptureSource source) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final capture = ref.read(disputeEvidenceCaptureProvider);
    final String? path;
    try {
      path = await capture.capture(source);
    } on PlatformException {
      return const AppFailure(code: 'PERMISSION_DENIED', message: InspectionController.permissionMessage);
    }
    if (path == null) return null;
    final file = await ref.read(disputeEvidenceProcessorProvider).prepare(path);
    if (file == null) {
      await capture.delete(path);
      return validationFailure(InspectionController.unreadablePhoto);
    }
    final result = await _repository.addEvidence(
      id,
      kind: kind,
      file: file,
      capturedAt: source == CaptureSource.camera ? ref.read(clockProvider)() : null,
      idempotencyKey: newIdempotencyKey(),
    );
    await capture.delete(path);
    if (!ref.mounted) return null;
    if (result case Failure(:final failure)) return failure;
    await refresh();
    return null;
  }

  Future<AppFailure?> removeEvidence(String evidenceId) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await _repository.removeEvidence(id, evidenceId);
    if (!ref.mounted) return null;
    if (result case Failure(:final failure)) return failure;
    await refresh();
    return null;
  }

  Future<AppFailure?> _apply(Future<Result<Dispute>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(value);
        ref.invalidate(bookingDetailProvider(value.bookingId));
        return null;
      case Failure(:final failure):
        return failure;
    }
  }
}

final disputeProvider = AsyncNotifierProvider.family<DisputeController, Dispute, String>(DisputeController.new);
