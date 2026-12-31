import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../core/network/idempotency.dart';
import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import '../../../core/network/retry_interceptor.dart';
import '../domain/messaging_repository.dart';

const conversationsPageSize = 20;

class ApiMessagingRepository implements MessagingRepository {
  ApiMessagingRepository({required this._dio, Delay? delay}) : _uploader = MultipartUploader(dio: _dio, delay: delay);

  final Dio _dio;
  final MultipartUploader _uploader;

  static String _messages(String bookingId) => '/bookings/$bookingId/messages';
  static String _conversation(String bookingId) => '/bookings/$bookingId/conversation';

  Future<Result<Map<String, dynamic>>> _json(Future<Response<Object?>> Function() call) =>
      guardApi(() async => (await call()).data! as Map<String, dynamic>);

  Future<Result<MessagingPreferences>> _preferences(Future<Response<Object?>> Function() call) =>
      guardApi(() async => MessagingPreferences.fromJson((await call()).data! as Map<String, dynamic>));

  @override
  Future<Result<Map<String, dynamic>>> conversations(ConversationQuery query, {required int page}) => _json(
        () => _dio.get('/me/conversations', queryParameters: {
          'filter': query.filter,
          if (query.text.isNotEmpty) 'q': query.text,
          'page': page,
          'pageSize': conversationsPageSize,
        }),
      );

  @override
  Future<Result<Map<String, dynamic>>> thread(String bookingId, {String? before}) =>
      _json(() => _dio.get(_messages(bookingId), queryParameters: {'before': ?before}));

  @override
  Future<Result<void>> send(String bookingId, String body, {required String idempotencyKey}) => guardApi(
        () async => _dio.post(
          _messages(bookingId),
          data: {'body': body},
          options: Options(headers: idempotencyHeaders(idempotencyKey)),
        ),
      );

  @override
  Future<Result<void>> sendFile(String bookingId, UploadFile file, {required String idempotencyKey}) =>
      _uploader.post<void>(
        _messages(bookingId),
        () => MultipartUploader.form(const {}, {'file': file}),
        (_) {},
        idempotencyKey: idempotencyKey,
      );

  @override
  Future<Result<Uint8List>> attachment(String bookingId, String messageId) => guardApi(() async {
        final response = await _dio.get<List<int>>(
          '${_messages(bookingId)}/$messageId/file',
          options: Options(responseType: ResponseType.bytes),
        );
        return Uint8List.fromList(response.data!);
      });

  @override
  Future<Result<void>> markRead(String bookingId) =>
      guardApi(() async => _dio.post('${_messages(bookingId)}/read'));

  @override
  Future<Result<void>> arrange(String bookingId, {bool? pinned, bool? archived}) => guardApi(
        () async => _dio.patch(_conversation(bookingId), data: {'pinned': ?pinned, 'archived': ?archived}),
      );

  @override
  Future<Result<void>> setBlocked(String bookingId, {required bool blocked}) {
    final path = '${_conversation(bookingId)}/block';
    return guardApi(() async => blocked ? _dio.post(path) : _dio.delete(path));
  }

  @override
  Future<Result<void>> report(String bookingId, String messageId, String reason) =>
      guardApi(() async => _dio.post('${_messages(bookingId)}/$messageId/report', data: {'reason': reason.trim()}));

  @override
  Future<Result<MessagingPreferences>> preferences() => _preferences(() => _dio.get('/me/messaging-preferences'));

  @override
  Future<Result<MessagingPreferences>> savePreferences(MessagingPreferences preferences) => _preferences(
        () => _dio.put('/me/messaging-preferences', data: {
          'quickReplies': preferences.quickReplies,
          'autoReply': preferences.autoReply,
        }),
      );
}
