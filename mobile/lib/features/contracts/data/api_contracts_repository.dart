import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../payments/domain/payment_models.dart' show PagedResult;
import '../domain/contract_codes.dart';
import '../domain/contract_models.dart';
import '../domain/contract_rules.dart';
import '../domain/contracts_repository.dart';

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
  Future<Result<ContractDocument>> sign(String documentId, {required String documentSha256, required String code}) =>
      _post(
        '${_documentPath(documentId)}/sign',
        ContractDocument.fromJson,
        data: {'documentSha256': documentSha256, 'consent': true, 'code': code},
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
  Future<Result<ContractPdf>> pdf(String documentId, PdfVariant variant) async {
    try {
      final response = await _dio.get<List<int>>(
        '${_documentPath(documentId)}/pdf',
        queryParameters: {'variant': variant.apiName},
        options: Options(responseType: ResponseType.bytes),
      );
      return Success(
        ContractPdf(
          bytes: Uint8List.fromList(response.data ?? const []),
          filename: _filename(response.headers.value('content-disposition')) ?? 'contrat-$documentId.pdf',
        ),
      );
    } on DioException catch (error) {
      return Failure(AppFailure.fromDioException(_withJsonBody(error)));
    }
  }

  static final _filenamePattern = RegExp(r'filename="?([^";]+)"?');

  static String? _filename(String? disposition) =>
      disposition == null ? null : _filenamePattern.firstMatch(disposition)?.group(1);

  /// A bytes request also gets its error body as bytes: decoded so the
  /// French message of the API reaches the screen.
  static DioException _withJsonBody(DioException error) {
    final response = error.response;
    final data = response?.data;
    if (response == null || data is! List<int>) return error;
    try {
      return error.copyWith(
        response: Response(
          requestOptions: response.requestOptions,
          statusCode: response.statusCode,
          headers: response.headers,
          data: jsonDecode(utf8.decode(data)),
        ),
      );
    } on FormatException {
      return error;
    }
  }
}
