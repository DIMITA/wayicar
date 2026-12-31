import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../../../shared/models/paged_result.dart';
import '../domain/contract_codes.dart';
import '../domain/contract_models.dart';
import '../domain/contract_rules.dart';
import '../domain/contracts_repository.dart';
import '../../../shared/data/file_download.dart';
import '../../../shared/data/json_api.dart';

class ApiContractsRepository implements ContractsRepository {
  ApiContractsRepository({required this._dio});

  final Dio _dio;

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  static String _documentPath(String id) => '/contracts/documents/$id';

  Future<Result<T>> _get<T>(String path, T Function(Map<String, dynamic> json) parse, {Map<String, dynamic>? query}) =>
      guardApi(() async => parse(_map((await _dio.get(path, queryParameters: query)).data)));

  Future<Result<T>> _post<T>(String path, T Function(Map<String, dynamic> json) parse, {Object? data}) =>
      guardApi(() async => parse(_map((await _dio.post(path, data: data)).data)));

  @override
  Future<Result<BookingContract>> bookingContract(String bookingId) =>
      _get('/bookings/$bookingId/contract', BookingContract.fromJson);

  @override
  Future<Result<ContractDocument>> document(String id) => _get(_documentPath(id), ContractDocument.fromJson);

  @override
  Future<Result<PagedResult<ContractDocumentSummary>>> myContracts(
    ContractListFilter filter, {
    required int page,
    required int pageSize,
  }) => _get(
    '/me/contracts',
    (json) => PagedResult.fromJson(json, ContractDocumentSummary.fromJson),
    query: {'kind': ?filter.kind?.apiName, 'status': ?filter.group.apiStatuses, 'page': page, 'pageSize': pageSize},
  );

  @override
  Future<Result<SignatureCodeTicket>> requestSignatureCode(String documentId) =>
      _post('${_documentPath(documentId)}/signature-code', SignatureCodeTicket.fromJson);

  @override
  Future<Result<ContractDocument>> sign(String documentId, {required String documentSha256, required String? code}) =>
      _post(
        '${_documentPath(documentId)}/sign',
        ContractDocument.fromJson,
        data: {'documentSha256': documentSha256, 'consent': true, 'code': ?code},
      );

  @override
  Future<Result<ContractDocument>> refuse(String documentId, {String? reason}) {
    final trimmed = reason?.trim() ?? '';
    return _post(
      '${_documentPath(documentId)}/refuse',
      ContractDocument.fromJson,
      data: {if (trimmed.isNotEmpty) 'reason': trimmed},
    );
  }

  @override
  Future<Result<ContractIntegrity>> integrity(String documentId) =>
      _get('${_documentPath(documentId)}/integrity', ContractIntegrity.fromJson);

  @override
  Future<Result<ContractProof>> proof(String documentId) =>
      _get('${_documentPath(documentId)}/proof', ContractProof.fromJson);

  @override
  Future<Result<ContractPdf>> pdf(String documentId, PdfVariant variant) => downloadFile(
        _dio,
        '${_documentPath(documentId)}/pdf',
        query: {'variant': variant.apiName},
        fallbackName: 'contrat-$documentId.pdf',
      );

  @override
  Future<Result<ContractShare>> share(String documentId) =>
      _post('${_documentPath(documentId)}/shares', ContractShare.fromJson);

  @override
  Future<Result<List<ContractShare>>> shares(String documentId) => callJson(
        () => _dio.get<Object?>('${_documentPath(documentId)}/shares'),
        (data) => jsonList((data! as Json)['items']).map(ContractShare.fromJson).toList(),
      );

  @override
  Future<Result<void>> revokeShare(String documentId, String shareId) =>
      callVoid(() => _dio.delete<Object?>('${_documentPath(documentId)}/shares/$shareId'));
}
