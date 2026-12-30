import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/inspections/domain/inspection.dart';
import 'package:wayicar/features/inspections/presentation/screens/fees_payment_screen.dart';
import 'package:wayicar/features/inspections/presentation/screens/inspection_screen.dart';
import 'package:wayicar/features/inspections/presentation/screens/return_summary_screen.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';

import '../features/bookings/booking_fakes.dart';
import '../features/bookings/booking_fixtures.dart';
import '../features/bookings/booking_screen_harness.dart';
import '../features/inspections/inspection_fakes.dart';
import '../features/inspections/inspection_fixtures.dart';
import '../helpers/fake_reviews_repository.dart';
import 'support/capture.dart';
import 'support/frame_booking.dart';

Uint8List _photo(String name) => File('test/pixel_perfect/photos/$name.jpg').readAsBytesSync();

/// The frames have no deposit: everything the fees cost is to pay.
Map<String, dynamic> _claim({required List<Map<String, dynamic>> lines, required int total, String? deadline}) => {
      ...reportJson(withFees: true),
      'lines': lines,
      'totalAmount': total,
      'depositAmount': 0,
      'retainedAmount': 0,
      'refundedAmount': 0,
      'outstandingAmount': total,
      'claim': {'status': 'PENDING_RESPONSE', 'canRespond': true, 'deadline': deadline},
    };

final _fees = _claim(
  total: 36000,
  lines: [
    {'kind': 'EXTRA_MILEAGE', 'quantity': 160, 'unitAmount': 150, 'amount': 24000, 'drivenKm': 910},
    {'kind': 'FUEL', 'quantity': 2, 'unitAmount': 6000, 'amount': 12000},
  ],
);

final _damage = _claim(
  total: 45000,
  // A Monday, as the frame writes it.
  deadline: '2025-10-20T18:00:00.000Z',
  lines: [
    {'kind': 'DAMAGE', 'damageId': 'd1', 'amount': 45000},
  ],
);

void main() {
  setUpAll(() {
    registerBookingFallbacks();
    registerInspectionFallbacks();
  });

  Future<void> capture(
    WidgetTester tester, {
    required String name,
    required Widget screen,
    required Map<String, dynamic> overview,
    Map<String, dynamic> booking = const {},
    Map<String, dynamic>? reviews,
  }) async {
    final inspections = MockInspectionsRepository();
    when(() => inspections.overview(any()))
        .thenAnswer((_) async => Success(InspectionOverview.fromJson(overview)));
    when(() => inspections.mediaBytes(any())).thenAnswer((invocation) async {
      final id = RegExp(r'media/m(\d+)/').firstMatch(invocation.positionalArguments.first as String)!.group(1)!;
      return Success(_photo(int.parse(id).isOdd ? 'rav4' : 'rav4_arriere'));
    });
    final base = frameBooking(status: 'COMPLETED');
    final harness = BookingHarness()
      ..showBooking({
        ...base,
        'checkedOutAt': '2026-10-27T16:40:00.000Z',
        'quote': {...base['quote'] as Map<String, dynamic>, 'includedKm': 750, 'extraKmPrice': 150},
        'vehicle': {...base['vehicle'] as Map<String, dynamic>, 'locationLabel': 'Fidjrossè'},
        ...booking,
      })
      ..operators = const [PaymentOperator.wave, PaymentOperator.mtn, PaymentOperator.moov]
      ..extraOverrides = [
        ...inspectionOverrides(
          repository: inspections,
          store: InMemoryInspectionLocalStore(),
          capture: FakePhotoCapture(),
        ),
      ];
    await captureScreen(
      tester,
      name: name,
      screen: screen,
      signedIn: true,
      overrides: harness.overrides,
      reviews: reviews == null ? null : FakeReviewsRepository(booking: reviews),
    );
  }

  final departure = inspectionJson(status: 'ARCHIVED');

  testWidgets('17 · Remise du véhicule', (tester) async {
    const photographed = ['FRONT', 'REAR', 'LEFT', 'RIGHT', 'FRONT_RIGHT', 'REAR_LEFT'];
    await capture(
      tester,
      name: '17-remise-du-vehicule-etat-des-lieux',
      screen: const InspectionScreen(bookingId: bookingId, phase: InspectionPhase.checkIn),
      booking: {'status': 'CONFIRMED', 'actions': ['CHECK_IN']},
      overview: overviewJson(
        checkIn: inspectionJson(
          status: 'PENDING_SIGNATURES',
          photographed: photographed,
          missing: const ['PHOTO_INTERIOR', 'PHOTO_DASHBOARD'],
          signedBy: const ['OWNER'],
        ),
      ),
    );
  });

  testWidgets('18 · Retour du véhicule', (tester) async {
    await capture(
      tester,
      name: '18-retour-du-vehicule',
      screen: const ReturnSummaryScreen(bookingId: bookingId),
      reviews: {'role': 'RENTER', 'canWrite': true, 'criteria': <String>[]},
      overview: overviewJson(
        checkIn: departure,
        checkOut: {
          ...inspectionJson(phase: 'CHECK_OUT', status: 'ARCHIVED'),
          'validatedAt': '2026-10-27T16:40:00.000Z',
        },
        report: {...reportJson(), 'depositAmount': 0, 'refundedAmount': 0},
      ),
    );
  });

  final withFees = overviewJson(
    checkIn: departure,
    checkOut: inspectionJson(phase: 'CHECK_OUT', status: 'VALIDATED'),
    report: _fees,
  );

  testWidgets('26 · Retour avec frais', (tester) async {
    await capture(
      tester,
      name: '26-retour-avec-frais',
      screen: const ReturnSummaryScreen(bookingId: bookingId),
      overview: withFees,
    );
  });

  testWidgets('26b · Paiement des frais de retour', (tester) async {
    final vehicle = frameBooking(status: 'COMPLETED')['vehicle'] as Map<String, dynamic>;
    await capture(
      tester,
      name: '26b-paiement-des-frais-de-retour',
      screen: const FeesPaymentScreen(bookingId: bookingId),
      booking: {
        'vehicle': {...vehicle, 'model': 'Corolla'},
        'startAt': '2026-10-10T08:00:00.000Z',
        'endAt': '2026-10-12T17:00:00.000Z',
      },
      overview: withFees,
    );
  });

  const october = {'startAt': '2026-10-16T08:00:00.000Z', 'endAt': '2026-10-18T17:00:00.000Z'};
  final arrival = inspectionJson(phase: 'CHECK_OUT', status: 'VALIDATED', damages: [
    {
      ...damageJson(estimatedAmount: 45000, mediaIds: const ['m2', 'm4']),
      'description': 'Rayure d’environ 15\u00a0cm sur le pare-chocs arrière, absente au départ.',
    },
  ]);
  Map<String, dynamic> dated(Map<String, dynamic> inspection, String at) => {
        ...inspection,
        'media': [for (final media in inspection['media'] as List<Map<String, dynamic>>) {...media, 'receivedAt': at}],
      };
  final damaged = overviewJson(
    checkIn: dated(departure, '2026-10-16T08:04:00.000Z'),
    checkOut: dated(arrival, '2026-10-18T18:12:00.000Z'),
    report: _damage,
  );

  testWidgets('27 · Dommage signalé', (tester) async {
    await capture(
      tester,
      name: '27-dommage-signale',
      screen: const ReturnSummaryScreen(bookingId: bookingId),
      booking: october,
      overview: damaged,
    );
  });

  testWidgets('27b · Paiement du dommage', (tester) async {
    await capture(
      tester,
      name: '27b-paiement-du-dommage',
      screen: const FeesPaymentScreen(bookingId: bookingId),
      booking: october,
      overview: damaged,
    );
  });
}
