import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/presentation/my_bookings_controller.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_payment_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_progress_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_request_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/bookings_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/cancel_booking_screen.dart';
import 'package:wayicar/features/home/presentation/home_tab.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/presentation/screens/kyc_hub_screen.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/search/domain/catalog_vehicle.dart';

import '../features/bookings/booking_fakes.dart';
import '../features/bookings/booking_fixtures.dart';
import '../features/bookings/booking_screen_harness.dart';
import '../features/kyc/kyc_fakes.dart';
import '../features/kyc/kyc_fixtures.dart';
import '../features/search/search_fixtures.dart';
import 'support/capture.dart';
import 'support/frame_booking.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  testWidgets('07b · Profil conducteur', (tester) async {
    final repository = MockKycRepository();
    when(repository.fetch).thenAnswer((_) async => Success(KycFile.fromJson(
          kycFileJson(documents: [kycDocumentJson()], missing: ['DRIVING_LICENCE', 'SELFIE']),
        )));
    await captureScreen(
      tester,
      name: '07b-profil-conducteur',
      screen: const KycHubScreen(),
      signedIn: true,
      overrides: kycOverrides(repository: repository),
    );
  });

  testWidgets('08 · Demande de réservation', (tester) async {
    final harness = BookingHarness();
    final quote = bookingQuoteJson(rental: 105000, deposit: 0);
    final vehicle = publicVehicleJson();
    when(() => harness.search.vehicle(any())).thenAnswer((_) async => Success(CatalogVehicle.fromJson({
          ...vehicle,
          'year': 2019,
          'photos': [
            {'id': 'p1', 'url': 'rav4', 'angle': 'FRONT'},
          ],
          'owner': {'firstName': 'Sènan'},
          'rating': {'average': 4.9, 'count': 38},
        })));
    when(() => harness.repository.quote(
          vehicleId: any(named: 'vehicleId'),
          startAt: any(named: 'startAt'),
          endAt: any(named: 'endAt'),
          options: any(named: 'options'),
        )).thenAnswer((_) async => Success(BookingQuote.fromJson({
          ...quote,
          'quote': {
            ...quote['quote'] as Map<String, dynamic>,
            'days': 3,
            'dayLines': [
              for (var day = 24; day < 27; day++) {'date': '2026-10-$day', 'price': 35000, 'promotionPercent': 0},
            ],
          },
          'price': framePrice,
        })));
    await captureScreen(
      tester,
      name: '08-demande-de-reservation',
      screen: BookingRequestScreen(vehicleId: 'v1', startAt: DateTime.parse(frameStart), endAt: DateTime.parse(frameEnd)),
      signedIn: true,
      overrides: harness.overrides,
    );
  });

  Future<void> captureBooking(
    WidgetTester tester, {
    required String name,
    required Widget screen,
    required Map<String, dynamic> booking,
    BookingHarness? harness,
    bool canPop = true,
    Future<void> Function()? prepare,
  }) {
    final used = (harness ?? BookingHarness())..showBooking(booking);
    return captureScreen(
      tester,
      name: name,
      screen: screen,
      signedIn: true,
      canPop: canPop,
      overrides: used.overrides,
      prepare: prepare,
    );
  }

  const progress = BookingProgressScreen(bookingId: bookingId);
  const payment = BookingPaymentScreen(bookingId: bookingId);

  testWidgets('08b · Demande envoyée', (tester) => captureBooking(
        tester,
        name: '08b-demande-envoyee',
        screen: progress,
        harness: BookingHarness()..now = DateTime.utc(2026, 10, 20, 8, 30),
        booking: frameBooking(status: 'PENDING_OWNER', responseDeadline: '2026-10-20T10:30:00.000Z'),
      ));

  testWidgets('08c · Demande acceptée', (tester) => captureBooking(
        tester,
        name: '08c-demande-acceptee',
        screen: progress,
        harness: BookingHarness()..now = DateTime.utc(2026, 10, 20, 11, 32),
        booking: frameBooking(status: 'PENDING_PAYMENT', paymentDeadline: '2026-10-20T21:30:00.000Z'),
      ));

  testWidgets('09 · Paiement', (tester) => captureBooking(
        tester,
        name: '09-paiement',
        screen: payment,
        harness: BookingHarness()
          ..operators = const [PaymentOperator.wave, PaymentOperator.mtn, PaymentOperator.moov],
        booking: frameBooking(status: 'PENDING_PAYMENT', paymentDeadline: '2026-10-20T21:30:00.000Z'),
      ));

  testWidgets('10 · Paiement - validation', (tester) {
    // 4 min 32 s left of a window that makes the ring of the frame, 150°.
    final harness = BookingHarness()
      ..now = DateTime.utc(2026, 10, 20, 21, 25, 28)
      ..operators = const [PaymentOperator.wave, PaymentOperator.mtn, PaymentOperator.moov];
    final pending = frameBooking(
      status: 'PENDING_PAYMENT',
      paymentDeadline: '2026-10-20T21:30:00.000Z',
      payments: [
        {...paymentItemJson(amount: 119250), 'createdAt': '2026-10-20T21:19:07.200Z'},
      ],
    );
    when(() => harness.repository.pay(bookingId, any(), changeId: any(named: 'changeId')))
        .thenAnswer((_) async => Success(BookingPaymentItem.fromJson(paymentItemJson(amount: 119250))));
    return captureBooking(
      tester,
      name: '10-paiement-validation',
      screen: payment,
      harness: harness,
      booking: frameBooking(status: 'PENDING_PAYMENT', paymentDeadline: '2026-10-20T21:30:00.000Z'),
      prepare: () async {
        harness.showBooking(pending);
        await tester.tap(find.byType(FilledButton));
      },
    );
  });

  testWidgets('11 · Réservation confirmée', (tester) => captureBooking(
        tester,
        name: '11-reservation-confirmee',
        screen: payment,
        booking: frameBooking(status: 'CONFIRMED'),
      ));

  Map<String, dynamic> item({
    required Map<String, dynamic> summary,
    required String model,
    required String photo,
    required int year,
    required String startAt,
    required String endAt,
    String brand = 'Toyota',
  }) =>
      {
        ...summary,
        'reference': 'WAY-4827',
        'startAt': startAt,
        'endAt': endAt,
        'vehicle': {
          'id': 'v1',
          'brand': brand,
          'model': model,
          'year': year,
          'city': 'Cotonou',
          'locationLabel': 'Fidjrossè',
          'timezone': 'Africa/Porto-Novo',
          'mainPhotoUrl': photo,
        },
      };

  Future<void> captureList(
    WidgetTester tester, {
    required String name,
    required DateTime now,
    required BookingStatusGroup group,
    required List<Map<String, dynamic>> items,
    bool online = true,
  }) {
    final harness = BookingHarness()..now = now;
    return captureScreen(
      tester,
      name: name,
      screen: inTabBar(const BookingsScreen(), HomeTab.bookings),
      signedIn: true,
      homeIndicatorBottom: tabBarIndicatorBottom,
      overrides: [
        ...harness.overrides,
        isOfflineProvider.overrideWithValue(!online),
        myBookingsProvider.overrideWithBuild((_, _) => MyBookingsState(
              group: group,
              items: AsyncData([for (final json in items) BookingSummary.fromJson(json)]),
              upcomingCount: 2,
              savedAt: online ? null : DateTime(now.year, now.month, now.day, 8, 42),
            )),
      ],
    );
  }

  testWidgets('12 · Mes réservations', (tester) => captureList(
        tester,
        name: '12-mes-reservations',
        now: DateTime.utc(2026, 10, 20, 8, 30),
        group: BookingStatusGroup.upcoming,
        online: false,
        items: [
          item(
            summary: bookingSummaryJson(status: 'CONFIRMED', counterpart: 'Sènan'),
            model: 'RAV4',
            photo: 'rav4',
            year: 2019,
            startAt: frameStart,
            endAt: frameEnd,
          ),
          item(
            summary: bookingSummaryJson(
              counterpart: 'Sènan',
              deadlineKind: 'OWNER_RESPONSE',
              deadlineAt: '2026-10-20T10:30:00.000Z',
            ),
            brand: 'Hyundai',
            model: 'Tucson',
            photo: 'tucson',
            year: 2021,
            startAt: '2026-11-07T09:00:00.000Z',
            endAt: '2026-11-08T18:00:00.000Z',
          ),
        ],
      ));

  testWidgets('12b · Réservations - en cours', (tester) => captureList(
        tester,
        name: '12b-reservations-en-cours',
        now: DateTime.utc(2026, 10, 25, 12),
        group: BookingStatusGroup.ongoing,
        items: [
          item(
            summary: bookingSummaryJson(status: 'IN_PROGRESS', counterpart: 'Sènan', days: 3, includedKm: 750),
            model: 'RAV4',
            photo: 'rav4',
            year: 2019,
            startAt: frameStart,
            endAt: frameEnd,
          ),
        ],
      ));

  testWidgets('12c · Réservations - passées', (tester) => captureList(
        tester,
        name: '12c-reservations-passees',
        now: DateTime.utc(2026, 10, 18, 12),
        group: BookingStatusGroup.past,
        items: [
          item(
            summary: bookingSummaryJson(
              status: 'COMPLETED',
              counterpart: 'Afi',
              disputeWindowEndsAt: '2026-10-19T12:00:00.000Z',
            ),
            model: 'Corolla',
            photo: 'corolla',
            year: 2018,
            startAt: '2026-10-10T08:00:00.000Z',
            endAt: '2026-10-12T08:00:00.000Z',
          ),
          item(
            summary: bookingSummaryJson(status: 'DISPUTED', counterpart: 'Sènan'),
            model: 'RAV4',
            photo: 'rav4',
            year: 2019,
            startAt: '2026-10-16T08:00:00.000Z',
            endAt: '2026-10-18T08:00:00.000Z',
          ),
          item(
            summary: bookingSummaryJson(
              status: 'CANCELLED',
              counterpart: 'Koffi',
              cancelledBy: 'OWNER',
              paidAmount: 119250,
              refundedAmount: 119250,
            ),
            brand: 'Hyundai',
            model: 'Tucson',
            photo: 'tucson',
            year: 2021,
            startAt: '2026-10-14T08:00:00.000Z',
            endAt: '2026-10-16T08:00:00.000Z',
          ),
        ],
      ));

  testWidgets('25 · Annuler la réservation', (tester) async {
    final harness = BookingHarness()..now = DateTime.utc(2026, 10, 20, 8, 41);
    harness.showBooking({
      ...frameBooking(status: 'CONFIRMED'),
      'payments': {'paidAmount': 119250, 'refundedAmount': 0, 'refundPendingAmount': 0, 'items': <Object>[]},
    });
    when(() => harness.repository.cancellationEstimate(any())).thenAnswer((_) async => Success(
          CancellationEstimate.fromJson({
            ...estimateJson(refundPercent: 100),
            'tiers': [
              {'minHoursBeforeStart': 24, 'refundPercent': 100},
              {'minHoursBeforeStart': 0, 'refundPercent': 50},
            ],
            'hoursBeforeStart': 95,
            'outcome': {
              'refundPercent': 100,
              'refund': {'rental': 114000, 'serviceFee': 5250, 'deposit': 0, 'total': 119250},
              'retained': {'rental': 0, 'serviceFee': 0, 'total': 0},
              'ownerPenaltyAmount': 0,
            },
          }),
        ));
    await captureScreen(
      tester,
      name: '25-annuler-la-reservation',
      screen: const CancelBookingScreen(bookingId: bookingId),
      signedIn: true,
      overrides: harness.overrides,
    );
  });
}
