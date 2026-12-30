import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/bookings/presentation/screens/accident_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/assistance_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_change_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/cancelled_by_owner_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/current_rental_screen.dart';
import 'package:wayicar/features/profile/data/photo_picker.dart';
import 'package:wayicar/features/search/domain/search_results.dart';

import '../features/bookings/booking_fakes.dart';
import '../features/bookings/booking_fixtures.dart';
import '../features/bookings/booking_screen_harness.dart';
import '../features/search/search_fakes.dart';
import '../features/search/search_fixtures.dart';
import '../helpers/mocks.dart';
import 'support/capture.dart';
import 'support/frame_booking.dart';

Map<String, dynamic> _rental({List<String> actions = const ['REQUEST_CHANGE', 'CHECK_OUT']}) => {
      ...frameBooking(status: 'IN_PROGRESS'),
      'actions': actions,
    };

void main() {
  setUpAll(() {
    registerBookingFallbacks();
    registerSearchFallbacks();
  });

  testWidgets('21 · Location en cours', (tester) async {
    final json = _rental();
    // « Jour 2 sur 3 », « 1 j 6 h » left and a bar at 55 % only agree when the
    // rental began on the evening of the 24th; its start is not shown.
    final harness = BookingHarness()
      ..now = DateTime.utc(2026, 10, 26, 11)
      ..showBooking({
        ...json,
        'startAt': '2026-10-24T22:20:00.000Z',
        'quote': {
          ...json['quote'] as Map<String, dynamic>,
          'includedKm': 750,
          'extraKmPrice': 150,
        },
        'vehicle': {
          ...json['vehicle'] as Map<String, dynamic>,
          'address': 'Fidjrossè, Cotonou',
          'locationLabel': 'Fidjrossè',
        },
        'checkIn': {'mileageKm': 48210, 'fuelLevelPercent': 100, 'notes': <String, dynamic>{}},
      });
    await captureScreen(
      tester,
      name: '21-location-en-cours',
      screen: const CurrentRentalScreen(bookingId: bookingId),
      signedIn: true,
      overrides: harness.overrides,
    );
  });

  testWidgets('22 · Assistance', (tester) async {
    await captureScreen(
      tester,
      name: '22-assistance',
      screen: const AssistanceScreen(bookingId: bookingId),
      signedIn: true,
      overrides: (BookingHarness()..showBooking(_rental())).overrides,
    );
  });

  testWidgets('23 · Déclarer un accident', (tester) async {
    final picker = FakePhotoPicker();
    final harness = BookingHarness()
      ..showBooking(_rental())
      ..extraOverrides = [scenePhotoPickerProvider.overrideWithValue(picker)];
    Future<void> add(String file) async {
      picker.photo = PickedPhoto(
        bytes: File('test/pixel_perfect/photos/$file').readAsBytesSync(),
        fileName: file,
      );
      await tester.tap(find.text('Ajouter'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Prendre une photo'));
      await tester.pumpAndSettle();
    }

    await captureScreen(
      tester,
      name: '23-declarer-un-accident',
      screen: const AccidentScreen(bookingId: bookingId),
      signedIn: true,
      overrides: harness.overrides,
      prepare: () async {
        await add('rav4.jpg');
        await add('rav4_arriere.jpg');
        await tester.enterText(find.byType(TextField).first, 'Bd de la Marina, Cotonou');
        FocusManager.instance.primaryFocus?.unfocus();
        await tester.tap(find.text('Oui').first);
        await tester.tap(find.text('Non').last);
        await tester.pumpAndSettle();
      },
    );
  });

  testWidgets('24 · Prolonger la location', (tester) async {
    final quote = bookingQuoteJson(rental: 35000, deposit: 0);
    final harness = BookingHarness()
      ..now = DateTime.utc(2026, 10, 26, 11)
      ..showBooking(_rental())
      ..showExtension(
        busyFrom: DateTime.utc(2026, 11, 7, 8),
        quote: {
          ...quote,
          'quote': {
            ...quote['quote'] as Map<String, dynamic>,
            'days': 1,
            'dayLines': [
              {'date': '2026-10-27', 'price': 35000, 'promotionPercent': 0},
            ],
          },
          'price': {
            ...framePrice,
            'rentalAmount': 35000,
            'optionsAmount': 3000,
            'serviceFeeAmount': 1750,
            'totalAmount': 39750,
            'lines': [
              {'kind': 'RENTAL', 'amount': 35000},
              {'kind': 'SERVICE_FEE', 'amount': 1750},
              {'kind': 'OPTIONS', 'amount': 3000},
            ],
          },
        },
      );
    await captureScreen(
      tester,
      name: '24-prolonger-la-location',
      screen: const BookingChangeScreen(bookingId: bookingId),
      signedIn: true,
      overrides: harness.overrides,
    );
  });

  testWidgets('28 · Annulation par le propriétaire', (tester) async {
    final harness = BookingHarness()
      ..now = DateTime.utc(2026, 10, 12, 9)
      ..extraOverrides = [
        goodwillProvider(bookingId).overrideWithValue(
          '5\u00a0000\u00a0FCFA offerts sur votre prochaine location, valables 3 mois.',
        ),
      ]
      ..showBooking({
        ...frameBooking(status: 'CANCELLED'),
        'owner': {'id': 'u2', 'firstName': 'Koffi'},
        'startAt': '2026-10-14T08:00:00.000Z',
        'endAt': '2026-10-16T17:00:00.000Z',
        'payments': {'paidAmount': 103500, 'refundedAmount': 0, 'refundPendingAmount': 103500, 'items': <Object>[]},
      });
    when(() => harness.search.preview(any(), size: any(named: 'size')))
        .thenAnswer((_) async => Success(SearchPage.fromJson(pageJson(results: [
              resultJson(id: 'a', model: 'RAV4', mainPhotoUrl: 'rav4'),
              resultJson(id: 'b', mainPhotoUrl: 'corolla'),
            ]))));
    await captureScreen(
      tester,
      name: '28-annulation-par-le-proprietaire',
      screen: const CancelledByOwnerScreen(bookingId: bookingId),
      signedIn: true,
      overrides: harness.overrides,
    );
  });
}
