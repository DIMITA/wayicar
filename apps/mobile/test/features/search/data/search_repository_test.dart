import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:carpool_mobile/core/network/dio_client.dart';
import 'package:carpool_mobile/features/search/data/search_repository.dart';
import 'package:carpool_mobile/features/search/domain/search_filters.dart';
import 'package:carpool_mobile/features/search/domain/search_result.dart';

class _MockDio extends Mock implements Dio {}

class _MockDioClient extends Mock implements DioClient {
  final Dio _raw;
  _MockDioClient(this._raw);

  @override
  Dio get raw => _raw;
}

final _sampleResponseData = <String, dynamic>{
  'items': [
    {
      'id': 'v1',
      'make': 'Toyota',
      'model': 'Corolla',
      'year': 2020,
      'dailyPriceFcfa': 20000,
      'pickupAddress': 'Plateau, Dakar',
      'seats': 5,
      'transmission': 'auto',
      'fuelType': 'essence',
      'withDriverAvailable': false,
      'driverDailyPriceFcfa': null,
      'photos': [
        {'slot': 'front', 'url': 'https://cdn.example.com/v1_front.jpg', 'orderIdx': 0},
      ],
      'host': {
        'id': 'u1',
        'firstName': 'Modou',
        'photoUrl': null,
      },
    },
  ],
  'page': 1,
  'pageSize': 20,
  'total': 1,
};

void main() {
  late _MockDio mockDio;
  late _MockDioClient mockDioClient;
  late SearchRepository repository;

  setUp(() {
    mockDio = _MockDio();
    mockDioClient = _MockDioClient(mockDio);
    repository = SearchRepository(mockDioClient);

    registerFallbackValue(RequestOptions(path: ''));
    registerFallbackValue(Options());
  });

  test('calls GET /vehicles/search with expected query params', () async {
    when(
      () => mockDio.get<Map<String, dynamic>>(
        any(),
        queryParameters: any(named: 'queryParameters'),
      ),
    ).thenAnswer(
      (_) async => Response(
        data: _sampleResponseData,
        statusCode: 200,
        requestOptions: RequestOptions(path: '/vehicles/search'),
      ),
    );

    const filters = SearchFilters(
      city: 'Dakar',
      withDriver: false,
      sort: SearchSort.priceAsc,
      page: 1,
      pageSize: 20,
    );

    await repository.search(filters);

    final captured = verify(
      () => mockDio.get<Map<String, dynamic>>(
        captureAny(),
        queryParameters: captureAny(named: 'queryParameters'),
      ),
    ).captured;

    expect(captured[0], '/vehicles/search');
    final params = captured[1] as Map<String, dynamic>;
    expect(params['city'], 'Dakar');
    expect(params['sort'], 'price_asc');
    expect(params['page'], 1);
    expect(params['pageSize'], 20);
    expect(params.containsKey('withDriver'), isFalse);
  });

  test('parses response into SearchResponse', () async {
    when(
      () => mockDio.get<Map<String, dynamic>>(
        any(),
        queryParameters: any(named: 'queryParameters'),
      ),
    ).thenAnswer(
      (_) async => Response(
        data: _sampleResponseData,
        statusCode: 200,
        requestOptions: RequestOptions(path: '/vehicles/search'),
      ),
    );

    final result = await repository.search(const SearchFilters());

    expect(result, isA<SearchResponse>());
    expect(result.total, 1);
    expect(result.page, 1);
    expect(result.pageSize, 20);
    expect(result.items.length, 1);

    final item = result.items.first;
    expect(item.id, 'v1');
    expect(item.make, 'Toyota');
    expect(item.model, 'Corolla');
    expect(item.year, 2020);
    expect(item.dailyPriceFcfa, 20000);
    expect(item.withDriverAvailable, isFalse);
    expect(item.driverDailyPriceFcfa, isNull);
    expect(item.photos.length, 1);
    expect(item.thumbnailUrl, 'https://cdn.example.com/v1_front.jpg');
    expect(item.host.id, 'u1');
    expect(item.host.firstName, 'Modou');
    expect(item.host.photoUrl, isNull);
  });

  test('propagates Dio exceptions to caller', () async {
    when(
      () => mockDio.get<Map<String, dynamic>>(
        any(),
        queryParameters: any(named: 'queryParameters'),
      ),
    ).thenThrow(
      DioException(
        requestOptions: RequestOptions(path: '/vehicles/search'),
        type: DioExceptionType.connectionTimeout,
      ),
    );

    expect(
      () => repository.search(const SearchFilters()),
      throwsA(isA<DioException>()),
    );
  });
}
