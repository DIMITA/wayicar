import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/data/booking_local_store.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_detail_screen.dart';

import '../../../../helpers/pump_app.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;

  setUp(() => harness = BookingHarness());

  const screen = BookingDetailScreen(bookingId: bookingId);

  testWidgets('the renter waits for the owner, with the deadline', (tester) async {
    harness.showBooking(bookingJson());
    await harness.pump(tester, screen);

    expect(find.text('En attente du propriétaire'), findsOneWidget);
    expect(find.textContaining('Vous ne payez qu’après son accord'), findsOneWidget);
    expect(find.text('Réponse attendue sous : 2 h 00 min'), findsOneWidget);
    expect(find.text('Annuler la réservation'), findsOneWidget);
    expect(find.text('Accepter la demande'), findsNothing);
    expect(find.textContaining('L’adresse exacte et l’immatriculation'), findsOneWidget);
  });

  testWidgets('the owner accepts with a message', (tester) async {
    harness.showBooking(bookingJson(role: 'OWNER', actions: ['ACCEPT', 'REFUSE']));
    when(() => harness.repository.accept(bookingId, message: any(named: 'message'))).thenAnswer(
      (_) async => Success(Booking.fromJson(bookingJson(role: 'OWNER', status: 'PENDING_PAYMENT', actions: ['CANCEL']))),
    );
    await harness.pump(tester, screen);

    expect(find.textContaining('Répondez avant'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Accepter la demande'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Bienvenue !');
    await tester.tap(find.widgetWithText(FilledButton, 'Accepter la demande').last);
    await tester.pumpAndSettle();

    verify(() => harness.repository.accept(bookingId, message: 'Bienvenue !')).called(1);
    expect(find.text('Demande acceptée.'), findsOneWidget);
    expect(find.text('En attente de paiement'), findsOneWidget);
  });

  testWidgets('the owner refuses with a reason', (tester) async {
    harness.showBooking(bookingJson(role: 'OWNER', actions: ['ACCEPT', 'REFUSE']));
    when(() => harness.repository.refuse(bookingId, reason: any(named: 'reason'), message: any(named: 'message')))
        .thenAnswer((_) async => Success(Booking.fromJson(bookingJson(role: 'OWNER', status: 'REFUSED', actions: []))));
    await harness.pump(tester, screen);

    await tapVisible(tester, find.widgetWithText(OutlinedButton, 'Refuser la demande'));
    await tester.tap(find.text('Dates qui ne conviennent pas'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(OutlinedButton, 'Refuser la demande').last);
    await tester.pumpAndSettle();

    verify(() => harness.repository.refuse(bookingId, reason: RefusalReason.datesNotSuitable, message: '')).called(1);
    expect(find.text('Demande refusée.'), findsOneWidget);
  });

  testWidgets('« Payer » opens the payment', (tester) async {
    harness.showBooking(bookingJson(
      status: 'PENDING_PAYMENT',
      actions: ['PAY', 'CANCEL'],
      paymentDeadline: '2026-10-20T10:45:00.000Z',
    ));
    await harness.pump(tester, screen, stubs: [AppRoutes.bookingPaymentPattern]);

    expect(find.text('Paiement attendu sous : 45 min 00 s'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.bookingPaymentPattern)), findsOneWidget);
  });

  testWidgets('offline: the copy is shown with its date, actions wait for the network', (tester) async {
    harness.store.bookings['u1:$bookingId'] =
        Cached(Booking.fromJson(bookingJson(role: 'OWNER', actions: ['ACCEPT', 'REFUSE'])), DateTime.utc(2026, 10, 19, 8));
    when(() => harness.repository.fetch(bookingId)).thenAnswer((_) async => const Failure(offlineFailure));
    await harness.pump(tester, screen, online: false);

    expect(find.textContaining('Données enregistrées le 19 oct. 2026'), findsOneWidget);
    expect(find.textContaining('Connexion requise pour agir'), findsOneWidget);
    final accept = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Accepter la demande'));
    expect(accept.onPressed, isNull);
  });

  testWidgets('the owner answers an extension request', (tester) async {
    harness.showBooking(bookingJson(
      status: 'CONFIRMED',
      role: 'OWNER',
      actions: ['CANCEL', 'CHECK_IN'],
      changes: [changeJson()],
      address: 'Rue 12',
      plateNumber: 'AB 1001 RB',
    ));
    when(() => harness.repository.acceptChange(bookingId, 'c1'))
        .thenAnswer((_) async => Success(BookingChange.fromJson(changeJson(status: 'PENDING_PAYMENT'))));
    await harness.pump(tester, screen);

    await scrollTo(tester, find.text('Prolongation'));
    expect(find.text('${formatFcfa(35000)} à payer'), findsOneWidget);
    await tapVisible(tester, find.widgetWithText(FilledButton, 'Accepter la modification'));
    await tester.tap(find.widgetWithText(FilledButton, 'Accepter'));
    await tester.pumpAndSettle();

    verify(() => harness.repository.acceptChange(bookingId, 'c1')).called(1);
    expect(find.text('Modification acceptée.'), findsOneWidget);
  });

  testWidgets('the renter confirms the readings entered by the owner', (tester) async {
    harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CANCEL', 'CHECK_IN'], checkIn: handoverJson()));
    await harness.pump(tester, screen, stubs: [AppRoutes.bookingHandoverPattern]);

    await tester.tap(find.widgetWithText(FilledButton, 'Valider le check-in'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.bookingHandoverPattern)), findsOneWidget);
  });

  testWidgets('once paid, the financial summary is one tap away (MFC-06F)', (tester) async {
    harness.showBooking(bookingJson(status: 'CONFIRMED', actions: const [], paidAmount: 170000));
    await harness.pump(tester, screen, stubs: [AppRoutes.bookingFinancesPattern]);

    await tapVisible(tester, find.text('Voir le bilan financier'));

    expect(find.text(stubFor(AppRoutes.bookingFinancesPattern)), findsOneWidget);
  });

  testWidgets('nothing paid, no financial summary', (tester) async {
    harness.showBooking(bookingJson());
    await harness.pump(tester, screen);

    expect(find.text('Voir le bilan financier'), findsNothing);
  });
}
