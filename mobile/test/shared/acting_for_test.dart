import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/state/acting_for.dart';

import '../helpers/fake_http_adapter.dart';

void main() {
  const fleet = ActingFor(ownerId: 'o1', ownerName: 'Koffi');

  Future<String?> headerOf(String path, ActingFor? current) async {
    final adapter = FakeHttpAdapter()..enqueueJson(200, <String, dynamic>{});
    final dio = fakeDio(adapter)..interceptors.add(ActingForInterceptor(() => current));
    await dio.get<Object?>(path);
    return adapter.requests.single.headers[ActingForInterceptor.header] as String?;
  }

  for (final path in [
    '/me/vehicles',
    '/me/vehicles/v1/pricing',
    '/me/owner/statistics',
    '/me/promo-codes',
    '/me/bookings',
    '/bookings/b1',
    '/bookings/b1/accept',
    '/bookings/b1/changes/c1/refuse',
  ]) {
    test('$path speaks for the owner', () async => expect(await headerOf(path, fleet), 'o1'));
  }

  for (final path in ['/me', '/me/wallet', '/me/fleet-memberships', '/bookings/quote', '/bookings/b1/payment', '/me/kyc']) {
    test('$path stays personal', () async => expect(await headerOf(path, fleet), isNull));
  }

  test('nothing is added on one’s own account', () async => expect(await headerOf('/me/vehicles', null), isNull));

  test('the interceptor leaves other options alone', () async {
    final options = RequestOptions(path: '/me/vehicles');
    expect(options.headers.containsKey(ActingForInterceptor.header), isFalse);
  });
}
