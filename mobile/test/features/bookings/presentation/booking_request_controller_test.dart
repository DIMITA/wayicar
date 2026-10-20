import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/bookings/data/booking_providers.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_repository.dart';
import 'package:wayicar/features/bookings/presentation/booking_request_controller.dart';

import '../../../helpers/test_container.dart';
import '../booking_fakes.dart';
import '../booking_fixtures.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late MockBookingRepository repository;

  final start = DateTime.utc(2026, 11, 2, 9);
  final end = DateTime.utc(2026, 11, 4, 9);
  final args = (vehicleId: 'v1', startAt: start, endAt: end);

  setUp(() {
    repository = MockBookingRepository();
    when(() => repository.quote(
          vehicleId: any(named: 'vehicleId'),
          startAt: any(named: 'startAt'),
          endAt: any(named: 'endAt'),
          options: any(named: 'options'),
        )).thenAnswer((_) async => Success(BookingQuote.fromJson(bookingQuoteJson())));
  });

  Future<ProviderContainer> container({bool online = true}) async {
    final c = makeContainer(
      signedIn: true,
      overrides: bookingOverrides(repository: repository, store: InMemoryBookingLocalStore(), online: online),
    );
    c.listen(connectivityProvider, (_, _) {});
    await c.read(connectivityProvider.future);
    c.listen(bookingRequestProvider(args), (_, _) {});
    await pumpEventQueue();
    return c;
  }

  test('quotes the dates of the sheet right away', () async {
    final c = await container();
    final state = c.read(bookingRequestProvider(args));
    expect(state.period!.startAt, start);
    expect(state.quote!.value!.price.totalAmount, 170000);
    expect(state.canSubmit, isFalse, reason: 'terms not accepted yet');
  });

  test('an option is quoted again', () async {
    final c = await container();
    c.read(bookingRequestProvider(args).notifier).toggleOption('CHILD_SEAT');
    await pumpEventQueue();
    verify(() => repository.quote(vehicleId: 'v1', startAt: start, endAt: end, options: {'CHILD_SEAT'})).called(1);
  });

  test('sends the request with the total shown', () async {
    when(() => repository.create(any())).thenAnswer((_) async => Success(sampleBooking()));
    final c = await container();
    final notifier = c.read(bookingRequestProvider(args).notifier)..setAcceptTerms(true);

    final booking = await notifier.submit(message: 'Bonjour');

    expect(booking!.id, bookingId);
    final draft = verify(() => repository.create(captureAny())).captured.single as BookingDraft;
    expect(draft.expectedTotalAmount, 170000);
    expect(draft.message, 'Bonjour');
  });

  test('a price change asks for a new confirmation', () async {
    when(() => repository.create(any())).thenAnswer((_) async => Failure(bookingFailure(
          priceChangedCode,
          'Le prix a changé.',
          details: {'totalAmount': 180000},
        )));
    final c = await container();
    final notifier = c.read(bookingRequestProvider(args).notifier)..setAcceptTerms(true);
    when(() => repository.quote(
          vehicleId: any(named: 'vehicleId'),
          startAt: any(named: 'startAt'),
          endAt: any(named: 'endAt'),
          options: any(named: 'options'),
        )).thenAnswer((_) async => Success(BookingQuote.fromJson(bookingQuoteJson(rental: 80000))));

    expect(await notifier.submit(), isNull);

    var state = c.read(bookingRequestProvider(args));
    expect(state.changedTotal, 180000);
    expect(state.quote!.value!.price.totalAmount, 180000);
    expect(state.canSubmit, isFalse);

    notifier.confirmChangedPrice();
    when(() => repository.create(any())).thenAnswer((_) async => Success(sampleBooking()));
    expect(await notifier.submit(), isNotNull);
    final draft = verify(() => repository.create(captureAny())).captured.last as BookingDraft;
    expect(draft.expectedTotalAmount, 180000);
    state = c.read(bookingRequestProvider(args));
    expect(state.changedTotal, isNull);
  });

  test('other refusals are kept to explain them', () async {
    final incomplete = bookingFailure('PROFILE_INCOMPLETE', 'Complétez votre profil.',
        status: 422, details: {'missing': ['address']});
    when(() => repository.create(any())).thenAnswer((_) async => Failure(incomplete));
    final c = await container();
    final notifier = c.read(bookingRequestProvider(args).notifier)..setAcceptTerms(true);

    expect(await notifier.submit(), isNull);
    expect(c.read(bookingRequestProvider(args)).failure, incomplete);
  });

  test('offline: the request is not sent', () async {
    final c = await container(online: false);
    final notifier = c.read(bookingRequestProvider(args).notifier)..setAcceptTerms(true);

    expect(await notifier.submit(), isNull);
    expect(c.read(bookingRequestProvider(args)).failure, offlineActionFailure);
    verifyNever(() => repository.create(any()));
  });

  test('an unavailable period cannot be requested', () async {
    when(() => repository.quote(
          vehicleId: any(named: 'vehicleId'),
          startAt: any(named: 'startAt'),
          endAt: any(named: 'endAt'),
          options: any(named: 'options'),
        )).thenAnswer((_) async => Success(BookingQuote.fromJson(bookingQuoteJson(available: false, reasons: ['BOOKED']))));
    final c = await container();
    c.read(bookingRequestProvider(args).notifier).setAcceptTerms(true);
    expect(c.read(bookingRequestProvider(args)).canSubmit, isFalse);
  });
}
