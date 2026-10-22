import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import '../../../core/network/retry_interceptor.dart';
import '../domain/inspection.dart';
import '../domain/inspections_repository.dart';

class ApiInspectionsRepository implements InspectionsRepository {
  ApiInspectionsRepository({required this._dio, Delay? delay}) : _uploader = MultipartUploader(dio: _dio, delay: delay);

  final Dio _dio;
  final MultipartUploader _uploader;

  static String _base(String bookingId) => '/bookings/$bookingId/inspections';

  static String _phase(String bookingId, InspectionPhase phase) => '${_base(bookingId)}/${phase.path}';

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  static Map<String, Object> _position(CapturePosition? position) =>
      position == null ? const {} : {'latitude': position.latitude, 'longitude': position.longitude};

  Future<Result<T>> _call<T>(Future<Response<dynamic>> Function() request, T Function(Object? data) parse) =>
      guardApi(() async => parse((await request()).data));

  Future<Result<Inspection>> _inspection(Future<Response<dynamic>> Function() request) =>
      _call(request, (data) => Inspection.fromJson(_map(data)));

  Future<Result<InspectionReport>> _report(Future<Response<dynamic>> Function() request) =>
      _call(request, (data) => InspectionReport.fromJson(_map(data)));

  @override
  Future<Result<InspectionOverview>> overview(String bookingId) =>
      _call(() => _dio.get(_base(bookingId)), (data) => InspectionOverview.fromJson(_map(data)));

  @override
  Future<Result<Inspection>> open(String bookingId, InspectionPhase phase) =>
      _inspection(() => _dio.post(_phase(bookingId, phase), data: const <String, Object>{}));

  @override
  Future<Result<Inspection>> saveReadings(String bookingId, InspectionPhase phase, ReadingsUpdate update) =>
      _inspection(() => _dio.put('${_phase(bookingId, phase)}/readings', data: update.toJson()));

  @override
  Future<Result<InspectionMedia>> uploadPhoto(
    String bookingId,
    InspectionPhase phase,
    PendingInspectionPhoto photo,
    UploadFile file, {
    UploadProgress? onProgress,
  }) =>
      _uploader.post(
        '${_phase(bookingId, phase)}/media',
        () => MultipartUploader.form({
          'zone': photo.zone.apiName,
          'capturedAt': photo.capturedAt.toUtc().toIso8601String(),
          if (photo.position case final position?) ...{
            'latitude': '${position.latitude}',
            'longitude': '${position.longitude}',
            if (position.accuracyM case final accuracy?) 'accuracyM': '$accuracy',
          },
        }, {'file': file}),
        (data) => InspectionMedia.fromJson(_map(data)),
        onProgress: onProgress,
        idempotencyKey: photo.idempotencyKey,
      );

  @override
  Future<Result<void>> deleteMedia(String bookingId, InspectionPhase phase, String mediaId) =>
      _call(() => _dio.delete('${_phase(bookingId, phase)}/media/$mediaId'), (_) {});

  @override
  Future<Result<InspectionDamage>> declareDamage(String bookingId, InspectionPhase phase, DamageDraft draft) => _call(
        () => _dio.post('${_phase(bookingId, phase)}/damages', data: draft.toJson()),
        (data) => InspectionDamage.fromJson(_map(data)),
      );

  @override
  Future<Result<void>> withdrawDamage(String bookingId, InspectionPhase phase, String damageId) =>
      _call(() => _dio.delete('${_phase(bookingId, phase)}/damages/$damageId'), (_) {});

  @override
  Future<Result<Inspection>> sign(String bookingId, InspectionPhase phase, {required int version, CapturePosition? position}) =>
      _inspection(() => _dio.post('${_phase(bookingId, phase)}/sign', data: {'version': version, ..._position(position)}));

  @override
  Future<Result<Inspection>> refuse(String bookingId, InspectionPhase phase, String reason) =>
      _inspection(() => _dio.post('${_phase(bookingId, phase)}/refuse', data: {'reason': reason.trim()}));

  @override
  Future<Result<InspectionReport>> report(String bookingId) => _report(() => _dio.get('${_base(bookingId)}/report'));

  @override
  Future<Result<InspectionReport>> acceptClaim(String bookingId) =>
      _report(() => _dio.post('/bookings/$bookingId/return-claim/accept', data: const <String, Object>{}));

  @override
  Future<Result<InspectionReport>> contestClaim(String bookingId, String reason) =>
      _report(() => _dio.post('/bookings/$bookingId/return-claim/contest', data: {'reason': reason.trim()}));

  @override
  Future<Result<Uint8List>> mediaBytes(String url) => _call(
        () => _dio.get<List<int>>(url, options: Options(responseType: ResponseType.bytes)),
        (data) => Uint8List.fromList(data! as List<int>),
      );
}
