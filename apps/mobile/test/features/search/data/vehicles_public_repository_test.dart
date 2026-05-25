import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/core/network/dio_client.dart';
import 'package:carpool_mobile/features/search/data/vehicles_public_repository.dart';
import 'package:carpool_mobile/features/search/domain/public_vehicle_detail.dart';

class _MockDio extends Mock implements Dio {}

class _MockDioClient extends Mock implements DioClient {
  final Dio _raw;
  _MockDioClient(this._raw);

  @override
  Dio get raw => _raw;
}

final _sampleVehicleJson = <String, dynamic>{
  'id': 'v99',
  'make': 'Honda',
  'model': 'Accord',
  'year': 2019,
  'mileageKm': 50000,
  'fuelType': 'essence',
  'transmission': 'manual',
  'seats': 5,
  'acAvailable': true,
  'equipment': ['Bluetooth'],
  'kmIncludedPerDay': 150,
  'extraKmPriceFcfa': 200,
  'smokingForbidden': true,
  'petsForbidden': true,
  'dailyPriceFcfa': 25000,
  'withDriverAvailable': false,
  'driverDailyPriceFcfa': null,
  'pickupAddress': 'Cocody, Abidjan',
  'pickupLat': '5.359952',
  'pickupLng': '-4.008256',
  'deliveryRadiusKm': 10,
  'photos': [
    {'slot': 'front', 'url': 'https://cdn.example.com/v99_front.jpg', 'orderIdx': 0},
  ],
  'host': {
    'id': 'u3',
    'firstName': 'Kofi',
    'photoUrl': null,
    'memberSinceYear': 2025,
  },
};

void main() {
  late _MockDio mockDio;
  late _MockDioClient mockDioClient;
  late VehiclesPublicRepository repository;

  setUp(() {
    mockDio = _MockDio();
    mockDioClient = _MockDioClient(mockDio);
    repository = VehiclesPublicRepository(mockDioClient);

    registerFallbackValue(RequestOptions(path: ''));
    registerFallbackValue(Options());
  });

  test('calls GET /vehicles/<id>', () async {
    when(
      () => mockDio.get<Map<String, dynamic>>(any()),
    ).thenAnswer(
      (_) async => Response(
        data: _sampleVehicleJson,
        statusCode: 200,
        requestOptions: RequestOptions(path: '/vehicles/v99'),
      ),
    );

    await repository.getById('v99');

    final captured = verify(
      () => mockDio.get<Map<String, dynamic>>(captureAny()),
    ).captured;

    expect(captured.single, '/vehicles/v99');
  });

  test('parses response into PublicVehicleDetail', () async {
    when(
      () => mockDio.get<Map<String, dynamic>>(any()),
    ).thenAnswer(
      (_) async => Response(
        data: _sampleVehicleJson,
        statusCode: 200,
        requestOptions: RequestOptions(path: '/vehicles/v99'),
      ),
    );

    final result = await repository.getById('v99');

    expect(result, isA<PublicVehicleDetail>());
    expect(result.id, 'v99');
    expect(result.make, 'Honda');
    expect(result.model, 'Accord');
    expect(result.year, 2019);
    expect(result.dailyPriceFcfa, 25000);
    expect(result.withDriverAvailable, isFalse);
    expect(result.driverDailyPriceFcfa, isNull);
    expect(result.pickupLat, closeTo(5.359952, 0.000001));
    expect(result.pickupLng, closeTo(-4.008256, 0.000001));
    expect(result.photos.length, 1);
    expect(result.thumbnailUrl, 'https://cdn.example.com/v99_front.jpg');
    expect(result.host.id, 'u3');
    expect(result.host.firstName, 'Kofi');
    expect(result.host.memberSinceYear, 2025);
  });

  test('propagates DioException to caller', () async {
    when(
      () => mockDio.get<Map<String, dynamic>>(any()),
    ).thenThrow(
      DioException(
        requestOptions: RequestOptions(path: '/vehicles/v99'),
        type: DioExceptionType.connectionTimeout,
      ),
    );

    expect(
      () => repository.getById('v99'),
      throwsA(isA<DioException>()),
    );
  });
}
