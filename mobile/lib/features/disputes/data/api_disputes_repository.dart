import 'package:dio/dio.dart';

import '../../../core/network/idempotency.dart';
import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import '../../../core/network/retry_interceptor.dart';
import '../domain/dispute_models.dart';
import '../domain/disputes_repository.dart';

class ApiDisputesRepository implements DisputesRepository {
  ApiDisputesRepository({required this._dio, Delay? delay}) : _uploader = MultipartUploader(dio: _dio, delay: delay);

  final Dio _dio;
  final MultipartUploader _uploader;

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  Future<Result<Dispute>> _dispute(Future<Response<dynamic>> Function() call) =>
      guardApi(() async => Dispute.fromJson(_map((await call()).data)));

  @override
  Future<Result<List<DisputeSummary>>> mine({String? bookingId}) => guardApi(() async {
    final json = _map((await _dio.get('/me/disputes', queryParameters: {'bookingId': ?bookingId})).data);
    return (json['items'] as List).cast<Map<String, dynamic>>().map(DisputeSummary.fromJson).toList();
  });

  @override
  Future<Result<Dispute>> detail(String id) => _dispute(() => _dio.get('/disputes/$id'));

  @override
  Future<Result<DisputeEvidence>> addEvidence(
    String id, {
    required EvidenceKind kind,
    required UploadFile file,
    String? description,
    DateTime? capturedAt,
    required String idempotencyKey,
    UploadProgress? onProgress,
  }) => _uploader.post(
    '/disputes/$id/evidence',
    () => MultipartUploader.form(
      {
        'kind': kind.apiName,
        if (description != null && description.trim().isNotEmpty) 'description': description.trim(),
        if (capturedAt != null) 'capturedAt': capturedAt.toUtc().toIso8601String(),
      },
      {'file': file},
    ),
    (data) => DisputeEvidence.fromJson(_map(data)),
    onProgress: onProgress,
    idempotencyKey: idempotencyKey,
  );

  @override
  Future<Result<void>> removeEvidence(String id, String evidenceId) =>
      guardApi(() async => _dio.delete('/disputes/$id/evidence/$evidenceId'));

  @override
  Future<Result<void>> sendMessage(String id, String body, {required String idempotencyKey}) => guardApi(
    () async => _dio.post(
      '/disputes/$id/messages',
      data: {'body': body.trim()},
      options: Options(headers: idempotencyHeaders(idempotencyKey)),
    ),
  );

  @override
  Future<Result<Dispute>> answerInfo(String id, String body) =>
      _dispute(() => _dio.post('/disputes/$id/info-response', data: {'body': body.trim()}));

  @override
  Future<Result<Dispute>> accept(String id) => _dispute(() => _dio.post('/disputes/$id/accept'));

  @override
  Future<Result<Dispute>> appeal(String id, String reason) =>
      _dispute(() => _dio.post('/disputes/$id/appeal', data: {'reason': reason.trim()}));
}
