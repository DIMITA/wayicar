import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/result.dart';
import '../../../shared/data/json_api.dart';
import '../domain/vehicle_tools.dart';

class ApiVehicleToolsRepository implements VehicleToolsRepository {
  ApiVehicleToolsRepository({required this._dio});

  final Dio _dio;

  static String _path(String vehicleId, String rest) => '/me/vehicles/$vehicleId/$rest';

  static String? _url(Object? data) => (data as Json?)?['url'] as String?;

  @override
  Future<Result<List<ServicePlan>>> servicePlans(String vehicleId) => callJson(
        () => _dio.get<Object?>(_path(vehicleId, 'service-plans')),
        (data) => jsonList(data).map(ServicePlan.fromJson).toList(),
      );

  @override
  Future<Result<void>> addServicePlan(
    String vehicleId, {
    required String label,
    required DateTime lastDoneOn,
    int? everyMonths,
    int? everyKm,
    int? lastDoneKm,
  }) =>
      callVoid(() => _dio.post<Object?>(_path(vehicleId, 'service-plans'), data: {
            'label': label,
            'lastDoneOn': apiDay(lastDoneOn),
            'everyMonths': ?everyMonths,
            'everyKm': ?everyKm,
            'lastDoneKm': ?lastDoneKm,
          }));

  @override
  Future<Result<void>> serviceDone(String vehicleId, String planId, {required DateTime doneOn, int? mileageKm}) =>
      callVoid(() => _dio.post<Object?>(
            _path(vehicleId, 'service-plans/$planId/done'),
            data: {'doneOn': apiDay(doneOn), 'mileageKm': ?mileageKm},
          ));

  @override
  Future<Result<void>> deleteServicePlan(String vehicleId, String planId) =>
      callVoid(() => _dio.delete<Object?>(_path(vehicleId, 'service-plans/$planId')));

  @override
  Future<Result<String>> duplicate(String vehicleId, String plateNumber) => callJson(
        () => _dio.post<Object?>(_path(vehicleId, 'duplicate'), data: {'plateNumber': plateNumber}),
        (data) => (data! as Json)['id'] as String,
      );

  @override
  Future<Result<String?>> calendarLink(String vehicleId) =>
      callJson(() => _dio.get<Object?>(_path(vehicleId, 'calendar/feed')), _url);

  @override
  Future<Result<String?>> createCalendarLink(String vehicleId) =>
      callJson(() => _dio.post<Object?>(_path(vehicleId, 'calendar/feed')), _url);

  @override
  Future<Result<void>> deleteCalendarLink(String vehicleId) =>
      callVoid(() => _dio.delete<Object?>(_path(vehicleId, 'calendar/feed')));

  @override
  Future<Result<VehicleTracker>> tracker(String vehicleId) =>
      callJson(() => _dio.get<Object?>(_path(vehicleId, 'tracker')), (data) => VehicleTracker.fromJson(data! as Json));

  @override
  Future<Result<void>> requestTracker(String vehicleId) =>
      callVoid(() => _dio.post<Object?>(_path(vehicleId, 'tracker'), data: {'acceptTrackerTerms': true}));

  @override
  Future<Result<List<TrackerAccess>>> bookingTrackerAccesses(String bookingId) => callJson(
        () => _dio.get<Object?>('/bookings/$bookingId/tracker'),
        (data) => jsonList((data! as Json)['accesses']).map(TrackerAccess.fromJson).toList(),
      );
}

final vehicleToolsRepositoryProvider = Provider<VehicleToolsRepository>(
  (ref) => ApiVehicleToolsRepository(dio: ref.watch(dioProvider)),
);
