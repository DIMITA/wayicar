import 'package:dio/dio.dart';

import '../../../core/network/idempotency.dart';
import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import '../../../core/network/retry_interceptor.dart';
import '../../../shared/data/file_download.dart';
import '../domain/vehicle.dart';
import '../domain/vehicle_calendar.dart';
import '../domain/vehicle_catalog.dart';
import '../domain/vehicle_codes.dart';
import '../domain/vehicle_records.dart';
import '../domain/vehicle_repository.dart';
import '../domain/vehicle_time.dart';

class ApiVehicleRepository implements VehicleRepository {
  ApiVehicleRepository({required this._dio, Delay? delay}) : _uploader = MultipartUploader(dio: _dio, delay: delay);

  final Dio _dio;
  final MultipartUploader _uploader;

  static String _vehicle(String id) => '/me/vehicles/$id';

  static String _iso(DateTime instant) => instant.toUtc().toIso8601String();

  static Map<String, dynamic> _map(Object? data) => data as Map<String, dynamic>;

  static List<T> _list<T>(Object? data, T Function(Map<String, dynamic>) parse) =>
      ((data as List?) ?? const []).map((item) => parse(item as Map<String, dynamic>)).toList();

  Future<Result<T>> _call<T>(Future<Response<dynamic>> Function() request, T Function(Object? data) parse) =>
      guardApi(() async => parse((await request()).data));

  Future<Result<void>> _noContent(Future<Response<dynamic>> Function() request) => guardApi(() async {
        await request();
      });

  Future<Result<Vehicle>> _vehicleCall(Future<Response<dynamic>> Function() request) =>
      _call(request, (data) => Vehicle.fromJson(_map(data)));

  Future<Result<List<VehiclePhoto>>> _photosCall(Future<Response<dynamic>> Function() request) =>
      _call(request, VehiclePhoto.listFromJson);

  @override
  Future<Result<VehicleCatalog>> fetchCatalog() =>
      _call(() => _dio.get('/vehicles/catalog'), (data) => VehicleCatalog.fromJson(_map(data)));

  @override
  Future<Result<List<VehicleSummary>>> fetchMine() =>
      _call(() => _dio.get('/me/vehicles'), (data) => _list(data, VehicleSummary.fromJson));

  @override
  Future<Result<Vehicle>> fetch(String id) => _vehicleCall(() => _dio.get(_vehicle(id)));

  @override
  Future<Result<Vehicle>> create(Map<String, Object?> body, {String? idempotencyKey}) => _vehicleCall(
    () => _dio.post(
      '/me/vehicles',
      data: body,
      options: Options(headers: idempotencyHeaders(idempotencyKey ?? newIdempotencyKey())),
    ),
  );

  @override
  Future<Result<Vehicle>> update(String id, Map<String, Object?> patch) =>
      _vehicleCall(() => _dio.patch(_vehicle(id), data: patch));

  @override
  Future<Result<Vehicle>> updateFeatures(String id, Map<String, Object?> body) =>
      _vehicleCall(() => _dio.put('${_vehicle(id)}/features', data: body));

  @override
  Future<Result<Vehicle>> updatePricing(String id, Map<String, Object?> body) =>
      _vehicleCall(() => _dio.put('${_vehicle(id)}/pricing', data: body));

  @override
  Future<Result<Vehicle>> submit(String id) => _vehicleCall(() => _dio.post('${_vehicle(id)}/submit'));

  @override
  Future<Result<Vehicle>> pause(String id) => _vehicleCall(() => _dio.post('${_vehicle(id)}/pause'));

  @override
  Future<Result<Vehicle>> resume(String id) => _vehicleCall(() => _dio.post('${_vehicle(id)}/resume'));

  @override
  Future<Result<Vehicle>> archive(String id) => _vehicleCall(() => _dio.post('${_vehicle(id)}/archive'));

  @override
  Future<Result<Vehicle>> restore(String id) => _vehicleCall(() => _dio.post('${_vehicle(id)}/restore'));

  @override
  Future<Result<void>> delete(String id) => _noContent(() => _dio.delete(_vehicle(id)));

  @override
  Future<Result<List<VehicleHistoryEntry>>> fetchHistory(String id, {String? ownerId}) => _call(
        () => _dio.get('${_vehicle(id)}/history'),
        (data) => _list(data, (json) => VehicleHistoryEntry.fromJson(json, ownerId: ownerId)),
      );

  @override
  Future<Result<List<VehiclePhoto>>> fetchPhotos(String id) => _photosCall(() => _dio.get('${_vehicle(id)}/photos'));

  @override
  Future<Result<List<VehiclePhoto>>> uploadPhoto(
    String id,
    UploadFile file, {
    PhotoAngle? angle,
    UploadProgress? onProgress,
  }) =>
      _uploader.post(
        '${_vehicle(id)}/photos',
        () => MultipartUploader.form({'angle': ?angle?.apiName}, {'file': file}),
        VehiclePhoto.listFromJson,
        onProgress: onProgress,
        idempotencyKey: newIdempotencyKey(),
      );

  @override
  Future<Result<List<VehiclePhoto>>> reorderPhotos(String id, List<String> photoIds) =>
      _photosCall(() => _dio.put('${_vehicle(id)}/photos/order', data: {'photoIds': photoIds}));

  @override
  Future<Result<List<VehiclePhoto>>> setMainPhoto(String id, String photoId) =>
      _photosCall(() => _dio.post('${_vehicle(id)}/photos/$photoId/main'));

  @override
  Future<Result<List<VehiclePhoto>>> deletePhoto(String id, String photoId) =>
      _photosCall(() => _dio.delete('${_vehicle(id)}/photos/$photoId'));

  @override
  Future<Result<List<VehicleDocument>>> fetchDocuments(String id) =>
      _call(() => _dio.get('${_vehicle(id)}/documents'), (data) => _list(data, VehicleDocument.fromJson));

  @override
  Future<Result<VehicleDocument>> uploadDocument(
    String id, {
    required VehicleDocumentType type,
    required Map<String, String> fields,
    required UploadFile front,
    UploadFile? back,
    UploadProgress? onProgress,
  }) =>
      _uploader.post(
        '${_vehicle(id)}/documents',
        () => MultipartUploader.form({'type': type.apiName, ...fields}, {'front': front, 'back': ?back}),
        (data) => VehicleDocument.fromJson(_map(data)),
        onProgress: onProgress,
      );

  @override
  Future<Result<void>> withdrawDocument(String id, String documentId) =>
      _noContent(() => _dio.delete('${_vehicle(id)}/documents/$documentId'));

  @override
  Future<Result<VehicleCalendar>> fetchCalendar(String id, Period window) => _call(
        () => _dio.get(
          '${_vehicle(id)}/calendar',
          queryParameters: {'from': _iso(window.startAt), 'to': _iso(window.endAt!)},
        ),
        (data) => VehicleCalendar.fromJson(_map(data)),
      );

  @override
  Future<Result<CalendarEntry>> createBlock(String id, {required Period period, String? note}) => _call(
        () => _dio.post(
          '${_vehicle(id)}/blocks',
          data: {'startAt': _iso(period.startAt), 'endAt': _iso(period.endAt!), 'note': ?note},
        ),
        (data) => CalendarEntry.fromJson({..._map(data), 'type': CalendarEntryType.blocked.apiName}),
      );

  @override
  Future<Result<void>> deleteBlock(String id, String blockId) =>
      _noContent(() => _dio.delete('${_vehicle(id)}/blocks/$blockId'));

  @override
  Future<Result<List<PriceRule>>> fetchPriceRules(String id) =>
      _call(() => _dio.get('${_vehicle(id)}/price-rules'), (data) => _list(data, PriceRule.fromJson));

  @override
  Future<Result<PriceRule>> createPriceRule(String id, Map<String, Object?> body) =>
      _call(() => _dio.post('${_vehicle(id)}/price-rules', data: body), (data) => PriceRule.fromJson(_map(data)));

  @override
  Future<Result<void>> deletePriceRule(String id, String ruleId) =>
      _noContent(() => _dio.delete('${_vehicle(id)}/price-rules/$ruleId'));

  @override
  Future<Result<VehicleQuote>> quote(String id, {required Period period, List<String> options = const []}) => _call(
        () => _dio.get('${_vehicle(id)}/quote', queryParameters: {
          'startAt': _iso(period.startAt),
          'endAt': _iso(period.endAt!),
          if (options.isNotEmpty) 'options': options.join(','),
        }),
        (data) => VehicleQuote.fromJson(_map(data)),
      );

  @override
  Future<Result<List<Maintenance>>> fetchMaintenances(String id) =>
      _call(() => _dio.get('${_vehicle(id)}/maintenances'), (data) => _list(data, Maintenance.fromJson));

  @override
  Future<Result<MaintenanceChange>> declareMaintenance(String id, Map<String, Object?> body) => _call(
        () => _dio.post('${_vehicle(id)}/maintenances', data: body),
        (data) => MaintenanceChange.fromJson(_map(data)),
      );

  @override
  Future<Result<MaintenanceChange>> extendMaintenance(String id, String maintenanceId, DateTime endAt) => _call(
        () => _dio.patch('${_vehicle(id)}/maintenances/$maintenanceId', data: {'endAt': _iso(endAt)}),
        (data) => MaintenanceChange.fromJson(_map(data)),
      );

  @override
  Future<Result<Maintenance>> resolveMaintenance(String id, String maintenanceId, String resolution) => _call(
        () => _dio.post('${_vehicle(id)}/maintenances/$maintenanceId/resolve', data: {'resolution': resolution}),
        (data) => Maintenance.fromJson(_map(data)),
      );

  @override
  Future<Result<Maintenance>> closeMaintenance(String id, String maintenanceId) => _call(
        () => _dio.post('${_vehicle(id)}/maintenances/$maintenanceId/close'),
        (data) => Maintenance.fromJson(_map(data)),
      );

  @override
  Future<Result<void>> saveMaintenanceCosts(
    String id,
    String maintenanceId, {
    required int? cost,
    required String? provider,
    required int? mileageKm,
  }) =>
      _noContent(() => _dio.put(
            '${_vehicle(id)}/maintenances/$maintenanceId/costs',
            data: {'cost': cost, 'provider': provider, 'mileageKm': mileageKm},
          ));

  @override
  Future<Result<void>> uploadMaintenanceInvoice(String id, String maintenanceId, UploadFile file) => _uploader.post(
        '${_vehicle(id)}/maintenances/$maintenanceId/invoice',
        () => MultipartUploader.form(const {}, {'file': file}),
        (_) {},
      );

  @override
  Future<Result<DownloadedFile>> maintenanceInvoice(String id, String maintenanceId) =>
      downloadFile(_dio, '${_vehicle(id)}/maintenances/$maintenanceId/invoice', fallbackName: 'facture-entretien');
}
