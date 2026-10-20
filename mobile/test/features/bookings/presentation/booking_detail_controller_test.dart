import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/domain/booking_repository.dart';
import 'package:wayicar/features/bookings/presentation/booking_detail_controller.dart';
import 'package:wayicar/features/bookings/presentation/my_bookings_controller.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/profile/presentation/current_user_controller.dart';
import 'package:wayicar/shared/data/cached.dart';
import 'package:wayicar/shared/state/offline_guard.dart';

import '../../../helpers/test_container.dart';
import '../booking_fakes.dart';
import '../booking_fixtures.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late MockBookingRepository repository;
  late InMemoryBookingLocalStore store;

  setUp(() {
    repository = MockBookingRepository();
    store = InMemoryBookingLocalStore();
  });

  Future<ProviderContainer> container({bool online = true, Duration poll = const Duration(seconds: 5)}) async {
    final value = makeContainer(
      signedIn: true,
      overrides: [
        ...bookingOverrides(repository: repository, store: store, online: online),
        bookingPollIntervalProvider.overrideWithValue(poll),
      ],
    );
    await value.read(currentUserProvider.future);
    value.listen(bookingDetailProvider(bookingId), (_, _) {});
    value.listen(connectivityProvider, (_, _) {});
    await value.read(connectivityProvider.future);
    return value;
  }

  void answer(Map<String, dynamic> json) =>
      when(() => repository.fetch(bookingId)).thenAnswer((_) async => Success(Booking.fromJson(json)));

  group('reading', () {
    test('loads the booking and keeps an offline copy', () async {
      answer(bookingJson());
      final c = await container();
      final detail = await c.read(bookingDetailProvider(bookingId).future);

      expect(detail.booking.status, BookingStatus.pendingOwner);
      expect(detail.savedAt, isNull);
      expect(store.bookings['u1:$bookingId']!.savedAt, bookingNow);
    });

    test('shows the offline copy with its date when the network is down', () async {
      store.bookings['u1:$bookingId'] = Cached(sampleBooking(status: 'CONFIRMED'), DateTime.utc(2026, 10, 19, 8));
      when(() => repository.fetch(bookingId)).thenAnswer((_) async => const Failure(offlineFailure));
      final c = await container();
      final detail = await c.read(bookingDetailProvider(bookingId).future);
      await pumpEventQueue();

      expect(c.read(bookingDetailProvider(bookingId)).value!.booking.status, BookingStatus.confirmed);
      expect(detail.savedAt, DateTime.utc(2026, 10, 19, 8));
    });

    test('the copy is replaced by the fresh booking', () async {
      store.bookings['u1:$bookingId'] = Cached(sampleBooking(), DateTime.utc(2026, 10, 19, 8));
      answer(bookingJson(status: 'PENDING_PAYMENT'));
      final c = await container();
      await c.read(bookingDetailProvider(bookingId).future);
      await pumpEventQueue();

      final detail = c.read(bookingDetailProvider(bookingId)).value!;
      expect(detail.booking.status, BookingStatus.pendingPayment);
      expect(detail.savedAt, isNull);
    });

    test('without copy, the failure is shown', () async {
      when(() => repository.fetch(bookingId)).thenAnswer((_) async => const Failure(offlineFailure));
      final c = await container();
      await expectLater(c.read(bookingDetailProvider(bookingId).future), throwsA(offlineFailure));
    });
  });

  group('actions', () {
    test('the owner accepts', () async {
      answer(bookingJson(role: 'OWNER', actions: ['ACCEPT', 'REFUSE']));
      when(() => repository.accept(bookingId, message: any(named: 'message'))).thenAnswer(
        (_) async => Success(Booking.fromJson(bookingJson(role: 'OWNER', status: 'PENDING_PAYMENT'))),
      );
      final c = await container();
      await c.read(bookingDetailProvider(bookingId).future);

      final failure = await c.read(bookingDetailProvider(bookingId).notifier).accept(message: 'Bienvenue');

      expect(failure, isNull);
      expect(c.read(bookingDetailProvider(bookingId)).value!.booking.status, BookingStatus.pendingPayment);
      verify(() => repository.accept(bookingId, message: 'Bienvenue')).called(1);
    });

    test('a status change reloads « Mes réservations »', () async {
      answer(bookingJson(role: 'OWNER', actions: ['ACCEPT', 'REFUSE']));
      when(() => repository.accept(bookingId, message: any(named: 'message'))).thenAnswer(
        (_) async => Success(Booking.fromJson(bookingJson(role: 'OWNER', status: 'PENDING_PAYMENT'))),
      );
      when(() => repository.list(
            role: any(named: 'role'),
            statuses: any(named: 'statuses'),
            page: any(named: 'page'),
            pageSize: any(named: 'pageSize'),
          )).thenAnswer((_) async => Success(BookingPage.fromJson(bookingPageJson([bookingSummaryJson()]))));
      final c = await container();
      c.listen(myBookingsProvider, (_, _) {});
      await c.read(bookingDetailProvider(bookingId).future);
      await pumpEventQueue();
      clearInteractions(repository);

      await c.read(bookingDetailProvider(bookingId).notifier).accept();
      await pumpEventQueue();

      verify(() => repository.list(
            role: any(named: 'role'),
            statuses: any(named: 'statuses'),
            page: 1,
            pageSize: any(named: 'pageSize'),
          )).called(1);
    });

    test('an action needs the network and is not queued', () async {
      store.bookings['u1:$bookingId'] = Cached(sampleBooking(), DateTime.utc(2026, 10, 19, 8));
      when(() => repository.fetch(bookingId)).thenAnswer((_) async => const Failure(offlineFailure));
      final c = await container(online: false);
      await c.read(bookingDetailProvider(bookingId).future);

      final failure = await c.read(bookingDetailProvider(bookingId).notifier).cancel(CancellationReason.changeOfPlans);

      expect(failure, offlineActionFailure);
      verifyNever(() => repository.cancel(any(), reason: any(named: 'reason'), message: any(named: 'message')));
    });

    test('an API refusal is returned and the booking kept', () async {
      answer(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN']));
      final notOpen = bookingFailure('CHECK_IN_NOT_OPEN', 'Le check-in ouvre 12 h avant le départ.');
      when(() => repository.checkIn(bookingId, any())).thenAnswer((_) async => Failure(notOpen));
      final c = await container();
      await c.read(bookingDetailProvider(bookingId).future);

      final failure = await c
          .read(bookingDetailProvider(bookingId).notifier)
          .checkIn(const HandoverReadings(mileageKm: 85000, fuelLevelPercent: 75));

      expect(failure, notOpen);
      expect(c.read(bookingDetailProvider(bookingId)).value!.booking.status, BookingStatus.confirmed);
    });

    test('answering a change reloads the booking', () async {
      answer(bookingJson(status: 'CONFIRMED', role: 'OWNER', changes: [changeJson()]));
      when(() => repository.acceptChange(bookingId, 'c1'))
          .thenAnswer((_) async => Success(BookingChange.fromJson(changeJson(status: 'PENDING_PAYMENT'))));
      final c = await container();
      await c.read(bookingDetailProvider(bookingId).future);
      answer(bookingJson(status: 'CONFIRMED', role: 'OWNER', changes: [changeJson(status: 'PENDING_PAYMENT')]));

      expect(await c.read(bookingDetailProvider(bookingId).notifier).acceptChange('c1'), isNull);

      expect(c.read(bookingDetailProvider(bookingId)).value!.booking.changes.single.status, ChangeStatus.pendingPayment);
    });

    test('withdrawing a change reloads the booking', () async {
      answer(bookingJson(status: 'CONFIRMED', changes: [changeJson(actions: ['WITHDRAW'])]));
      when(() => repository.withdrawChange(bookingId, 'c1'))
          .thenAnswer((_) async => Success(BookingChange.fromJson(changeJson(status: 'CANCELLED'))));
      final c = await container();
      await c.read(bookingDetailProvider(bookingId).future);
      answer(bookingJson(status: 'CONFIRMED', changes: [changeJson(status: 'CANCELLED')]));

      expect(await c.read(bookingDetailProvider(bookingId).notifier).withdrawChange('c1'), isNull);

      verify(() => repository.withdrawChange(bookingId, 'c1')).called(1);
      expect(c.read(bookingDetailProvider(bookingId)).value!.booking.changes.single.status, ChangeStatus.cancelled);
    });

    test('a change request returns the change', () async {
      answer(bookingJson(status: 'CONFIRMED'));
      when(() => repository.requestChange(bookingId,
              startAt: any(named: 'startAt'), endAt: any(named: 'endAt'), message: any(named: 'message')))
          .thenAnswer((_) async => Success(BookingChange.fromJson(changeJson())));
      final c = await container();
      await c.read(bookingDetailProvider(bookingId).future);

      final (change, failure) = await c
          .read(bookingDetailProvider(bookingId).notifier)
          .requestChange(endAt: DateTime.utc(2026, 11, 5, 9), message: 'Vol décalé');

      expect(failure, isNull);
      expect(change!.id, 'c1');
    });
  });

  group('payment', () {
    test('polls until the payment is confirmed', () async {
      answer(bookingJson(status: 'PENDING_PAYMENT', paymentDeadline: '2026-10-20T11:00:00.000Z'));
      when(() => repository.pay(bookingId, any(), changeId: any(named: 'changeId')))
          .thenAnswer((_) async => Success(BookingPaymentItem.fromJson(paymentItemJson())));
      final c = await container(poll: const Duration(milliseconds: 10));
      final sub = c.listen(bookingDetailProvider(bookingId), (_, _) {});
      addTearDown(sub.close);
      await c.read(bookingDetailProvider(bookingId).future);
      final notifier = c.read(bookingDetailProvider(bookingId).notifier);

      answer(bookingJson(status: 'PENDING_PAYMENT', payments: [paymentItemJson()]));
      expect(await notifier.pay(const PaymentRequest(operator: PaymentOperator.mtn)), isNull);
      expect(notifier.isWatchingPayment, isTrue);
      expect(c.read(bookingDetailProvider(bookingId)).value!.booking.payments.items.single.status, PaymentStatus.pending);

      answer(bookingJson(status: 'CONFIRMED', payments: [paymentItemJson(status: 'SUCCEEDED')]));
      await Future<void>.delayed(const Duration(milliseconds: 60));

      expect(c.read(bookingDetailProvider(bookingId)).value!.booking.status, BookingStatus.confirmed);
      expect(notifier.isWatchingPayment, isFalse);
      clearInteractions(repository);
      await Future<void>.delayed(const Duration(milliseconds: 40));
      verifyNever(() => repository.fetch(bookingId));
    });

    test('a declined payment is returned and nothing is watched', () async {
      answer(bookingJson(status: 'PENDING_PAYMENT'));
      final declined = bookingFailure('PAYMENT_DECLINED', 'Paiement refusé par l’opérateur.', status: 422);
      when(() => repository.pay(bookingId, any(), changeId: any(named: 'changeId')))
          .thenAnswer((_) async => Failure(declined));
      final c = await container();
      await c.read(bookingDetailProvider(bookingId).future);

      final failure = await c
          .read(bookingDetailProvider(bookingId).notifier)
          .pay(const PaymentRequest(operator: PaymentOperator.moov, phone: '+22997123456'));

      expect(failure, declined);
      expect(c.read(bookingDetailProvider(bookingId).notifier).isWatchingPayment, isFalse);
    });
  });
}
