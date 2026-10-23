import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import 'dispute_models.dart';

/// The party routes of MFC-11 (docs/api/MFC-11.md). Opening goes through the booking
/// (`BookingRepository.openDispute`), which creates the case in the same transaction.
abstract interface class DisputesRepository {
  Future<Result<List<DisputeSummary>>> mine({String? bookingId});

  Future<Result<Dispute>> detail(String id);

  /// [idempotencyKey]: the same one on every retry of the same file.
  Future<Result<DisputeEvidence>> addEvidence(
    String id, {
    required EvidenceKind kind,
    required UploadFile file,
    String? description,
    DateTime? capturedAt,
    required String idempotencyKey,
    UploadProgress? onProgress,
  });

  Future<Result<void>> removeEvidence(String id, String evidenceId);

  Future<Result<void>> sendMessage(String id, String body, {required String idempotencyKey});

  Future<Result<Dispute>> answerInfo(String id, String body);

  Future<Result<Dispute>> accept(String id);

  Future<Result<Dispute>> appeal(String id, String reason);
}
