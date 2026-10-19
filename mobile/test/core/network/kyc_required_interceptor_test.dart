import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/kyc_required_interceptor.dart';

import '../../helpers/fake_http_adapter.dart';

void main() {
  late FakeHttpAdapter adapter;
  late Dio dio;
  late List<KycRequiredEvent> events;

  setUp(() {
    adapter = FakeHttpAdapter();
    events = [];
    dio = fakeDio(adapter)..interceptors.add(KycRequiredInterceptor(onKycRequired: events.add));
  });

  test('announces a KYC_REQUIRED refusal and still fails the request', () async {
    adapter.enqueueJson(403, {
      'statusCode': 403,
      'code': 'KYC_REQUIRED',
      'message': 'Vérifiez votre identité pour publier un véhicule.',
      'details': {'status': 'NOT_STARTED', 'purpose': 'LISTING', 'missingDocuments': ['IDENTITY']},
    });

    await expectLater(dio.post<void>('/vehicles'), throwsA(isA<DioException>()));

    expect(events.single.message, 'Vérifiez votre identité pour publier un véhicule.');
    expect(events.single.purpose, 'LISTING');
  });

  test('ignores the other refusals', () async {
    adapter.enqueueJson(403, {'statusCode': 403, 'code': 'FORBIDDEN', 'message': 'Non.'});

    await expectLater(dio.get<void>('/x'), throwsA(isA<DioException>()));

    expect(events, isEmpty);
  });
}
