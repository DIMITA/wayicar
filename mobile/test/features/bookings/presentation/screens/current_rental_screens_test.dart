import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/presentation/screens/accident_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/assistance_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/cancelled_by_owner_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/current_rental_screen.dart';
import 'package:wayicar/features/bookings/presentation/widgets/booking_summary_card.dart';
import 'package:wayicar/features/profile/data/photo_picker.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/shared/widgets/feedback.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';
import '../../../search/search_fakes.dart';
import '../../../search/search_fixtures.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';

/// A transparent 1 × 1 PNG.
final _pixel = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
);

void main() {
  setUpAll(() {
    registerBookingFallbacks();
    registerSearchFallbacks();
  });

  late BookingHarness harness;

  setUp(() => harness = BookingHarness());

  group('current rental (Figma 21)', () {
    const screen = CurrentRentalScreen(bookingId: bookingId);

    for (final (label, route) in const [
      ('Prolonger', AppRoutes.bookingChangePattern),
      ('Assistance', AppRoutes.bookingAssistancePattern),
      ('Écrire à Koffi', AppRoutes.conversationPattern),
      ('Voir la réservation', AppRoutes.bookingPattern),
      ('Commencer l’état des lieux de retour', AppRoutes.bookingInspectionPattern),
    ]) {
      testWidgets('« $label » opens its screen', (tester) async {
        harness.showBooking(bookingJson(status: 'IN_PROGRESS', actions: ['REQUEST_CHANGE', 'CHECK_OUT']));
        await harness.pump(tester, screen, stubs: [route]);

        await tapVisible(tester, find.text(label));
        expect(find.text(stubFor(route)), findsOneWidget);
      });
    }

    testWidgets('what the API refuses cannot be started', (tester) async {
      harness.showBooking(bookingJson(status: 'IN_PROGRESS', actions: []));
      await harness.pump(tester, screen);

      final button = tester.widget<FilledButton>(find.byType(FilledButton));
      expect(button.onPressed, isNull);
    });
  });

  test('a booking of the list opens on the screen of its status', () {
    String open(String status, {String role = 'RENTER', String? cancelledBy}) => summaryDestination(
          BookingSummary.fromJson(bookingSummaryJson(status: status, role: role, cancelledBy: cancelledBy)),
        );
    expect(open('IN_PROGRESS'), AppRoutes.bookingRental(bookingId));
    expect(open('IN_PROGRESS', role: 'OWNER'), AppRoutes.booking(bookingId));
    expect(open('CANCELLED', cancelledBy: 'OWNER'), AppRoutes.bookingCancelled(bookingId));
    expect(open('CANCELLED', cancelledBy: 'RENTER'), AppRoutes.booking(bookingId));
    expect(open('CONFIRMED'), AppRoutes.booking(bookingId));
  });

  group('assistance (Figma 22)', () {
    testWidgets('an accident opens its declaration, the rest is announced as coming', (tester) async {
      harness.showBooking(bookingJson(status: 'IN_PROGRESS'));
      await harness.pump(
        tester,
        const AssistanceScreen(bookingId: bookingId),
        stubs: [AppRoutes.bookingAccidentPattern],
      );

      expect(find.text('Quelqu’un est blessé ?'), findsOneWidget);
      await tester.tap(find.text('Panne'));
      await tester.pump();
      expect(find.text(comingSoonMessage), findsOneWidget);

      await tester.tap(find.text('Accident'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.bookingAccidentPattern)), findsOneWidget);
    });
  });

  group('accident (Figma 23)', () {
    testWidgets('the advice shows without a report, and nothing is claimed as sent', (tester) async {
      harness.showBooking(bookingJson(status: 'IN_PROGRESS'));
      await harness.pump(tester, const AccidentScreen(bookingId: bookingId));

      expect(find.textContaining('Sans constat'), findsNothing);
      await tapVisible(tester, find.text('Non').last);
      expect(find.textContaining('Sans constat'), findsOneWidget);

      await tester.tap(find.text('Envoyer la déclaration'));
      await tester.pump();
      expect(find.text(comingSoonMessage), findsOneWidget);
    });

    testWidgets('a photo joins the others', (tester) async {
      harness
        ..showBooking(bookingJson(status: 'IN_PROGRESS'))
        ..extraOverrides = [
          scenePhotoPickerProvider.overrideWithValue(
            FakePhotoPicker(PickedPhoto(bytes: _pixel, fileName: 'a.png')),
          ),
        ];
      await harness.pump(tester, const AccidentScreen(bookingId: bookingId));

      await tester.tap(find.text('Ajouter'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Prendre une photo'));
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('Photo 1'), findsOneWidget);
    });
  });

  group('cancelled by the owner (Figma 28)', () {
    const screen = CancelledByOwnerScreen(bookingId: bookingId);

    Map<String, dynamic> cancelled({int refunded = 0, int pending = 0}) => {
          ...bookingJson(status: 'CANCELLED', actions: []),
          'payments': {
            'paidAmount': refunded + pending,
            'refundedAmount': refunded,
            'refundPendingAmount': pending,
            'items': <Object>[],
          },
        };

    void found(List<Map<String, dynamic>> results) =>
        when(() => harness.search.preview(any(), size: any(named: 'size')))
            .thenAnswer((_) async => Success(SearchPage.fromJson(pageJson(results: results))));

    testWidgets('the refund, and other vehicles than the cancelled one', (tester) async {
      harness.showBooking(cancelled(pending: 103500));
      found([resultJson(id: 'v1'), resultJson(id: 'v2')]);
      await harness.pump(tester, screen);

      expect(find.text('Koffi a dû annuler votre réservation'), findsOneWidget);
      expect(find.text('103\u00a0500\u00a0FCFA remboursés'), findsOneWidget);
      expect(find.text('Libres du 2 au 4 novembre'), findsOneWidget);
      expect(find.textContaining('Corolla'), findsOneWidget);
      expect(find.textContaining('offerts'), findsNothing, reason: 'the API has no voucher');
    });

    testWidgets('nothing paid, nothing found: no empty section', (tester) async {
      harness.showBooking(cancelled());
      found([]);
      await harness.pump(tester, screen);

      expect(find.textContaining('Rien ne vous a été débité'), findsOneWidget);
      expect(find.textContaining('remboursés'), findsNothing);
      expect(find.textContaining('Libres du'), findsNothing);
    });
  });
}
