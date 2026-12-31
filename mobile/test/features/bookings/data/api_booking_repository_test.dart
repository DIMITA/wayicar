import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/network/retry_interceptor.dart';
import 'package:wayicar/features/bookings/data/api_booking_repository.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/domain/booking_delivery.dart';
import 'package:wayicar/shared/models/geo_point.dart';
import 'package:wayicar/features/bookings/domain/booking_repository.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../booking_fixtures.dart';

T valueOf<T>(Result<T> result) => (result as Success<T>).value;

void main() {
  late FakeHttpAdapter adapter;
  late ApiBookingRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiBookingRepository(dio: fakeDio(adapter));
  });

  RequestOptions last() => adapter.requests.last;

  final start = DateTime.utc(2026, 11, 2, 9);
  final end = DateTime.utc(2026, 11, 4, 9);

  test('quotes a period with options', () async {
    adapter.enqueueJson(200, bookingQuoteJson());
    final quote = valueOf(await repository.quote(vehicleId: 'v1', startAt: start, endAt: end, options: {'CHILD_SEAT'}));
    expect(quote.price.totalAmount, 170000);
    expect([last().method, last().path], ['POST', '/bookings/quote']);
    expect(last().data, {
      'vehicleId': 'v1',
      'startAt': '2026-11-02T09:00:00.000Z',
      'endAt': '2026-11-04T09:00:00.000Z',
      'options': ['CHILD_SEAT'],
    });
  });

  test('asks for a delivery in the quote and the request (WF-35)', () async {
    const delivery = DeliveryRequest(kind: DeliveryPlace.airport, address: ' Hall B ', position: GeoPoint(6.36, 2.38));
    const body = {'kind': 'AIRPORT', 'address': 'Hall B', 'latitude': 6.36, 'longitude': 2.38};
    adapter
      ..enqueueJson(200, bookingQuoteJson())
      ..enqueueJson(201, bookingJson(delivery: deliveryJson()));
    await repository.quote(vehicleId: 'v1', startAt: start, endAt: end, delivery: delivery);
    expect((last().data as Map)['delivery'], body);
    final booking = valueOf(await repository.create(BookingDraft(
      vehicleId: 'v1',
      startAt: start,
      endAt: end,
      options: const {},
      delivery: delivery,
      expectedTotalAmount: 170000,
    )));
    expect((last().data as Map)['delivery'], body);
    expect(booking.delivery?.status, DeliveryStatus.planned);
    expect(booking.delivery?.fee, 3200);
  });

  test('announces and confirms a delivery', () async {
    adapter
      ..enqueueJson(200, bookingJson(role: 'OWNER', delivery: deliveryJson(status: 'ARRIVED')))
      ..enqueueJson(200, bookingJson(delivery: deliveryJson(status: 'RECEIVED')));
    expect(valueOf(await repository.announceDelivery('b1')).delivery?.status, DeliveryStatus.arrived);
    expect([last().method, last().path], ['POST', '/bookings/b1/delivery/arrived']);
    expect(valueOf(await repository.confirmDelivery('b1')).delivery?.status, DeliveryStatus.received);
    expect([last().method, last().path], ['POST', '/bookings/b1/delivery/confirm']);
  });

  test('sends a request with the total shown to the renter', () async {
    adapter.enqueueJson(201, bookingJson());
    final booking = valueOf(await repository.create(BookingDraft(
      vehicleId: 'v1',
      startAt: start,
      endAt: end,
      options: const {},
      message: '  Bonjour  ',
      expectedTotalAmount: 170000,
    )));
    expect(booking.id, bookingId);
    expect([last().method, last().path], ['POST', '/bookings']);
    expect(last().data, {
      'vehicleId': 'v1',
      'startAt': '2026-11-02T09:00:00.000Z',
      'endAt': '2026-11-04T09:00:00.000Z',
      'options': <String>[],
      'message': 'Bonjour',
      'acceptRentalTerms': true,
      'expectedTotalAmount': 170000,
    });
  });

  test('an empty message is not sent', () async {
    adapter.enqueueJson(201, bookingJson());
    await repository.create(BookingDraft(
      vehicleId: 'v1',
      startAt: start,
      endAt: end,
      options: const {},
      message: ' ',
      expectedTotalAmount: 170000,
    ));
    expect((last().data as Map).containsKey('message'), isFalse);
  });

  test('a price change comes back with the new total', () async {
    adapter.enqueueJson(409, {
      'statusCode': 409,
      'code': 'BOOKING_PRICE_CHANGED',
      'message': 'Le prix a changé.',
      'details': {'totalAmount': 180000},
    });
    final result = await repository.create(BookingDraft(
      vehicleId: 'v1',
      startAt: start,
      endAt: end,
      options: const {},
      expectedTotalAmount: 170000,
    ));
    final failure = (result as Failure).failure;
    expect(failure.code, 'BOOKING_PRICE_CHANGED');
    expect(failure.details?['totalAmount'], 180000);
  });

  test('reads a booking and its timeline', () async {
    adapter
      ..enqueueJson(200, bookingJson())
      ..enqueueJson(200, [eventJson(), eventJson(id: 'e2', type: 'ACCEPT')]);
    expect(valueOf(await repository.fetch('b1')).id, 'b1');
    expect(last().path, '/bookings/b1');
    expect(valueOf(await repository.events('b1')).map((e) => e.type), ['CREATED', 'ACCEPT']);
    expect(last().path, '/bookings/b1/events');
  });

  test('lists my bookings with role, statuses and page', () async {
    adapter.enqueueJson(200, bookingPageJson([bookingSummaryJson()]));
    final page = valueOf(await repository.list(
      role: BookingRole.owner,
      statuses: const [BookingStatus.pendingOwner, BookingStatus.pendingPayment],
      page: 2,
      pageSize: 20,
    ));
    expect(page.items.single.id, bookingId);
    expect(last().path, '/me/bookings');
    expect(last().queryParameters, {
      'role': 'OWNER',
      'status': 'PENDING_OWNER,PENDING_PAYMENT',
      'page': 2,
      'pageSize': 20,
    });
  });

  test('without filter, only the page is sent', () async {
    adapter.enqueueJson(200, bookingPageJson([]));
    await repository.list(page: 1, pageSize: 20);
    expect(last().queryParameters, {'page': 1, 'pageSize': 20});
  });

  test('the owner accepts or refuses', () async {
    adapter
      ..enqueueJson(200, bookingJson(status: 'PENDING_PAYMENT', role: 'OWNER'))
      ..enqueueJson(200, bookingJson(status: 'REFUSED', role: 'OWNER'));
    await repository.accept('b1', message: 'Avec plaisir');
    expect([last().path, last().data], ['/bookings/b1/accept', {'message': 'Avec plaisir'}]);
    final refused = valueOf(await repository.refuse('b1', reason: RefusalReason.datesNotSuitable));
    expect(refused.status, BookingStatus.refused);
    expect([last().path, last().data], ['/bookings/b1/refuse', {'reason': 'DATES_NOT_SUITABLE'}]);
  });

  test('pays with an operator, the account number by default', () async {
    adapter
      ..enqueueJson(200, paymentItemJson())
      ..enqueueJson(200, paymentItemJson(changeId: 'c1'));
    final payment = valueOf(await repository.pay('b1', const PaymentRequest(operator: PaymentOperator.mtn)));
    expect(payment.status, PaymentStatus.pending);
    expect([last().path, last().data], ['/bookings/b1/payment', {'operator': 'MTN'}]);
    await repository.pay('b1', const PaymentRequest(operator: PaymentOperator.moov, phone: '+22997123456'), changeId: 'c1');
    expect([last().path, last().data], [
      '/bookings/b1/changes/c1/payment',
      {'operator': 'MOOV', 'phone': '+22997123456'},
    ]);
  });

  test('estimates then cancels', () async {
    adapter
      ..enqueueJson(200, estimateJson())
      ..enqueueJson(200, bookingJson(status: 'CANCELLED'));
    expect(valueOf(await repository.cancellationEstimate('b1')).refundTotal, 135000);
    expect([last().method, last().path], ['GET', '/bookings/b1/cancellation']);
    await repository.cancel('b1', reason: CancellationReason.changeOfPlans, message: 'Désolé');
    expect([last().path, last().data], [
      '/bookings/b1/cancel',
      {'reason': 'CHANGE_OF_PLANS', 'message': 'Désolé'},
    ]);
  });

  test('requests and answers a change', () async {
    adapter
      ..enqueueJson(201, changeJson())
      ..enqueueJson(200, changeJson(status: 'PENDING_PAYMENT'))
      ..enqueueJson(200, changeJson(status: 'REFUSED'));
    final change = valueOf(await repository.requestChange('b1', endAt: end, message: 'Vol décalé'));
    expect(change.id, 'c1');
    expect([last().path, last().data], [
      '/bookings/b1/changes',
      {'endAt': '2026-11-04T09:00:00.000Z', 'message': 'Vol décalé'},
    ]);
    await repository.acceptChange('b1', 'c1');
    expect(last().path, '/bookings/b1/changes/c1/accept');
    await repository.refuseChange('b1', 'c1');
    expect(last().path, '/bookings/b1/changes/c1/refuse');
  });

  test('opens a dispute', () async {
    adapter.enqueueJson(200, bookingJson(status: 'DISPUTED'));
    final booking = valueOf(await repository.openDispute('b1', reason: DisputeReason.damage, description: 'Rétroviseur cassé'));
    expect(booking.status, BookingStatus.disputed);
    expect([last().path, last().data], [
      '/bookings/b1/disputes',
      {'reason': 'DAMAGE', 'description': 'Rétroviseur cassé'},
    ]);
  });

  test('network errors become failures', () async {
    adapter.enqueueError(DioExceptionType.connectionError);
    final result = await repository.fetch('b1');
    expect((result as Failure).failure.isNetwork, isTrue);
  });

  group('Idempotency-Key', () {
    BookingDraft draft({String? key}) => BookingDraft(
      vehicleId: 'v1',
      startAt: start,
      endAt: end,
      options: const {},
      expectedTotalAmount: 170000,
      idempotencyKey: key,
    );

    test('sends the key of the user action and replays it after a cut', () async {
      final dio = fakeDio(adapter);
      dio.interceptors.add(RetryInterceptor(dio: dio, delay: (_) async {}));
      adapter
        ..enqueueError(DioExceptionType.connectionError)
        ..enqueueJson(201, bookingJson());
      final booking = valueOf(await ApiBookingRepository(dio: dio).create(draft(key: 'k-book-1')));
      expect(booking.id, bookingId);
      expect(adapter.requests.map((r) => r.headers['Idempotency-Key']), ['k-book-1', 'k-book-1']);
    });

    test('generates a key when none is given', () async {
      adapter.enqueueJson(201, bookingJson());
      await repository.create(draft());
      expect(last().headers['Idempotency-Key'], isA<String>().having((k) => k.length, 'length', 36));
    });
  });

  test('withdraws a change request', () async {
    adapter.enqueueJson(200, changeJson(status: 'CANCELLED'));
    final change = valueOf(await repository.withdrawChange('b1', 'c1'));
    expect(change.status, ChangeStatus.cancelled);
    expect([last().method, last().path], ['POST', '/bookings/b1/changes/c1/withdraw']);
  });
}
