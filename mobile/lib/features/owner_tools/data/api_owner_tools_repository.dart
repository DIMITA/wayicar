import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/result.dart';
import '../../../shared/data/file_download.dart';
import '../../../shared/data/json_api.dart';
import '../domain/owner_tools.dart';
import '../domain/owner_tools_repository.dart';

class ApiOwnerToolsRepository implements OwnerToolsRepository {
  ApiOwnerToolsRepository({required this._dio});

  final Dio _dio;

  Future<Result<T>> _one<T>(String path, T Function(Json json) parse, {Json? query}) =>
      callJson(() => _dio.get<Object?>(path, queryParameters: query), (data) => parse(data! as Json));

  Future<Result<List<T>>> _list<T>(String path, T Function(Json json) parse, {Json? query}) =>
      callJson(() => _dio.get<Object?>(path, queryParameters: query), (data) => jsonList(data).map(parse).toList());

  Future<Result<void>> _post(String path, [Json? body]) => callVoid(() => _dio.post<Object?>(path, data: body));

  Future<Result<void>> _delete(String path) => callVoid(() => _dio.delete<Object?>(path));

  static List<String> _names(Set<FleetPermission> permissions) =>
      [for (final permission in FleetPermission.values) if (permissions.contains(permission)) permission.apiName];

  @override
  Future<Result<OwnerStatistics>> statistics({required DateTime from, required DateTime to}) =>
      _one('/me/owner/statistics', OwnerStatistics.fromJson, query: {'from': apiDay(from), 'to': apiDay(to)});

  @override
  Future<Result<OwnerForecast>> forecast(int days) =>
      _one('/me/owner/forecast', OwnerForecast.fromJson, query: {'days': days});

  @override
  Future<Result<List<OwnerAdvice>>> advice() =>
      _one('/me/owner/advice', (json) => jsonList(json['items']).map(OwnerAdvice.fromJson).toList());

  @override
  Future<Result<void>> decideAdvice(String key, {required bool apply}) =>
      _post('/me/owner/advice/${Uri.encodeComponent(key)}/decision', {'apply': apply});

  @override
  Future<Result<PriceSimulation>> simulate({required String vehicleId, required int dailyPrice}) => callJson(
        () => _dio.post<Object?>('/me/owner/simulations', data: {'vehicleId': vehicleId, 'dailyPrice': dailyPrice}),
        (data) => PriceSimulation.fromJson(data! as Json),
      );

  @override
  Future<Result<List<FleetVehicle>>> calendar({required DateTime from, required DateTime to}) =>
      _list('/me/owner/calendar', FleetVehicle.fromJson, query: {'from': apiDay(from), 'to': apiDay(to)});

  @override
  Future<Result<List<PromoCode>>> promoCodes() => _list('/me/promo-codes', PromoCode.fromJson);

  @override
  Future<Result<void>> createPromoCode({
    required String code,
    required int discountPercent,
    required DateTime start,
    required DateTime end,
    int? maxUses,
    String? vehicleId,
  }) =>
      _post('/me/promo-codes', {
        'code': code,
        'discountPercent': discountPercent,
        'startDate': apiDay(start),
        'endDate': apiDay(end),
        'maxUses': ?maxUses,
        'vehicleId': ?vehicleId,
      });

  @override
  Future<Result<void>> disablePromoCode(String id) => _post('/me/promo-codes/$id/disable');

  @override
  Future<Result<List<OwnerReport>>> reports() => _list('/me/owner/reports', OwnerReport.fromJson);

  @override
  Future<Result<void>> createReport({
    required ReportType type,
    required ReportFormat format,
    required DateTime from,
    required DateTime to,
  }) =>
      _post('/me/owner/reports',
          {'type': type.apiName, 'format': format.apiName, 'from': apiDay(from), 'to': apiDay(to)});

  @override
  Future<Result<DownloadedFile>> reportFile(String id) =>
      downloadFile(_dio, '/me/owner/reports/$id/file', fallbackName: 'rapport-$id');

  @override
  Future<Result<List<ReportSchedule>>> reportSchedules() =>
      _list('/me/owner/report-schedules', ReportSchedule.fromJson);

  @override
  Future<Result<void>> scheduleReport({
    required ReportType type,
    required ReportFormat format,
    required ReportFrequency frequency,
  }) =>
      _post('/me/owner/report-schedules',
          {'type': type.apiName, 'format': format.apiName, 'frequency': frequency.apiName});

  @override
  Future<Result<void>> deleteSchedule(String id) => _delete('/me/owner/report-schedules/$id');

  @override
  Future<Result<List<FleetManager>>> managers() => _list('/me/fleet/members', FleetManager.fromJson);

  @override
  Future<Result<void>> inviteManager(String phone, Set<FleetPermission> permissions) =>
      _post('/me/fleet/members', {'phone': phone, 'permissions': _names(permissions)});

  @override
  Future<Result<void>> changeManager(String id, Set<FleetPermission> permissions) =>
      callVoid(() => _dio.put<Object?>('/me/fleet/members/$id', data: {'permissions': _names(permissions)}));

  @override
  Future<Result<void>> removeManager(String id) => _delete('/me/fleet/members/$id');

  @override
  Future<Result<List<ManagerAction>>> managerActions() => _list('/me/fleet/actions', ManagerAction.fromJson);

  @override
  Future<Result<List<FleetMembership>>> memberships() => _list('/me/fleet-memberships', FleetMembership.fromJson);

  @override
  Future<Result<void>> answerMembership(String id, {required bool accept}) =>
      _post('/me/fleet-memberships/$id/${accept ? 'accept' : 'decline'}');

  @override
  Future<Result<void>> leaveMembership(String id) => _delete('/me/fleet-memberships/$id');
}

final ownerToolsRepositoryProvider = Provider<OwnerToolsRepository>(
  (ref) => ApiOwnerToolsRepository(dio: ref.watch(dioProvider)),
);
