import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_progress_screen.dart';

import '../../../../helpers/pump_app.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;

  setUp(() => harness = BookingHarness());

  const screen = BookingProgressScreen(bookingId: bookingId);
  const stubs = [AppRoutes.bookings, AppRoutes.bookingPaymentPattern];

  Map<String, dynamic> accepted() => bookingJson(
        status: 'PENDING_PAYMENT',
        actions: ['PAY', 'CANCEL'],
        paymentDeadline: '2026-10-20T10:45:00.000Z',
      );

  testWidgets('sent: until when the owner answers, and nothing paid (Figma 08b)', (tester) async {
    harness.showBooking(bookingJson());
    await harness.pump(tester, screen, stubs: stubs);

    expect(find.text('Demande envoyée à Koffi'), findsOneWidget);
    expect(find.textContaining('Koffi a jusqu’à 13:00 pour répondre'), findsOneWidget);
    expect(find.text('Paiement de ${formatFcfa(170000)}'), findsOneWidget);
    expect(find.textContaining('Vous n’avez rien payé.'), findsOneWidget);

    await tester.tap(find.text('Voir mes réservations'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.bookings)), findsOneWidget);
  });

  testWidgets('sent: the owner can be written to', (tester) async {
    harness.showBooking(bookingJson());
    await harness.pump(tester, screen, stubs: [AppRoutes.conversationPattern]);

    await tester.tap(find.text('Écrire à Koffi'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.conversationPattern)), findsOneWidget);
  });

  testWidgets('the answer of the owner arrives while the screen is open', (tester) async {
    harness.showBooking(bookingJson());
    await harness.pump(tester, screen, stubs: stubs);
    harness.showBooking(accepted());

    await tester.pump(const Duration(seconds: 31));
    await tester.pumpAndSettle();

    expect(find.text('Koffi a accepté votre demande'), findsOneWidget);
  });

  testWidgets('accepted: the time left and the payment (Figma 08c)', (tester) async {
    harness.showBooking(accepted());
    await harness.pump(tester, screen, stubs: stubs);

    expect(find.text('Acceptée'), findsOneWidget);
    expect(find.text('À payer avant 11:45 - il reste 45:00'), findsOneWidget);
    expect(find.text('2 → 4 nov. · remise à Fidjrossè'), findsOneWidget);

    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.bookingPaymentPattern)), findsOneWidget);
  });

  testWidgets('refused meanwhile: says so and leads to the booking', (tester) async {
    harness.showBooking(bookingJson(status: 'REFUSED', actions: []));
    await harness.pump(tester, screen, stubs: stubs);

    expect(find.text('Refusée'), findsOneWidget);
    await tester.tap(find.text('Voir la réservation'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.bookingPattern)), findsOneWidget);
  });
}
