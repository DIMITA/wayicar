import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_detail_screen.dart';
import 'package:wayicar/shared/data/cached.dart';

import '../../../../helpers/pump_app.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_tools.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_tools_providers.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;

  setUp(() => harness = BookingHarness());

  const screen = BookingDetailScreen(bookingId: bookingId);

  testWidgets('the renter waits for the owner, with the deadline', (tester) async {
    harness.showBooking(bookingJson());
    await harness.pump(tester, screen);

    expect(find.text('En attente'), findsOneWidget);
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

    expect(find.textContaining('Hors connexion - données du 19 oct. 2026'), findsOneWidget);
    expect(find.textContaining('Connexion requise pour agir'), findsOneWidget);
    final accept = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Accepter la demande'));
    expect(accept.onPressed, isNull);
  });

  testWidgets('the owner answers an extension request', (tester) async {
    harness.showBooking(bookingJson(
      status: 'CONFIRMED',
      role: 'OWNER',
      actions: ['CANCEL', 'CHECK_IN'],
      changes: [changeJson(actions: ['ACCEPT', 'REFUSE'])],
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

  testWidgets('the check-in opens the departure inspection (MFC-08A)', (tester) async {
    harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CANCEL', 'CHECK_IN']));
    await harness.pump(tester, screen, stubs: [AppRoutes.bookingInspectionPattern]);

    await tester.tap(find.widgetWithText(FilledButton, 'Faire l’état des lieux de départ'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.bookingInspectionPattern)), findsOneWidget);
  });

  testWidgets('after the return, the summary is one tap away (MFC-08D)', (tester) async {
    harness.showBooking(bookingJson(status: 'COMPLETED', actions: const ['OPEN_DISPUTE'], checkIn: handoverJson(), checkedOutAt: '2026-11-04T09:10:00.000Z'));
    await harness.pump(tester, screen, stubs: [AppRoutes.bookingReturnPattern]);

    await tester.scrollUntilVisible(find.text('Voir le bilan du retour'), 200);
    await tester.tap(find.text('Voir le bilan du retour'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.bookingReturnPattern)), findsOneWidget);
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

  group('modification requests follow their actions', () {
    testWidgets('the author withdraws his pending request', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CANCEL'], changes: [changeJson(actions: ['WITHDRAW'])]));
      when(() => harness.repository.withdrawChange(bookingId, 'c1'))
          .thenAnswer((_) async => Success(BookingChange.fromJson(changeJson(status: 'CANCELLED'))));
      await harness.pump(tester, screen);

      expect(find.text('Accepter la modification'), findsNothing);
      await tapVisible(tester, find.widgetWithText(OutlinedButton, 'Retirer la demande'));
      await tester.tap(find.widgetWithText(DangerButton, 'Retirer'));
      await tester.pumpAndSettle();

      verify(() => harness.repository.withdrawChange(bookingId, 'c1')).called(1);
      expect(find.text('Demande de modification retirée.'), findsOneWidget);
    });

    testWidgets('without actions from the API, no button is guessed', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', role: 'OWNER', actions: ['CANCEL'], changes: [changeJson()]));
      await harness.pump(tester, screen);

      await scrollTo(tester, find.text('Prolongation'));
      expect(find.text('Accepter la modification'), findsNothing);
      expect(find.text('Retirer la demande'), findsNothing);
    });

    testWidgets('the renter pays the extra amount when the API offers it', (tester) async {
      harness.showBooking(bookingJson(
        status: 'CONFIRMED',
        actions: ['CANCEL'],
        changes: [changeJson(status: 'PENDING_PAYMENT', actions: ['PAY', 'WITHDRAW'], paymentDeadline: '2026-10-20T11:00:00.000Z')],
      ));
      await harness.pump(tester, screen, stubs: [AppRoutes.bookingPaymentPattern]);

      await scrollTo(tester, find.text('Payer le supplément de ${formatFcfa(35000)}'));
      expect(find.text('Retirer la demande'), findsOneWidget);
    });
  });

  testWidgets('times are those of the vehicle, with a notice when the phone differs', (tester) async {
    harness.phoneOffset = Duration.zero;
    harness.showBooking(bookingJson(status: 'CONFIRMED', actions: const []));
    await harness.pump(tester, screen);

    await scrollTo(tester, find.text('2 nov. 2026 à 10h00'));
    expect(find.text('2 nov. 2026 à 10h00'), findsOneWidget);
    expect(find.textContaining('heure locale du véhicule (Cotonou, UTC+1)'), findsOneWidget);
  });

  testWidgets('no notice when the phone is in the vehicle zone', (tester) async {
    harness.phoneOffset = const Duration(hours: 1);
    harness.showBooking(bookingJson(status: 'CONFIRMED', actions: const []));
    await harness.pump(tester, screen);

    expect(find.textContaining('heure locale du véhicule'), findsNothing);
  });

  group('delivery (WF-35)', () {
    testWidgets('the owner announces the arrival', (tester) async {
      harness.showBooking(bookingJson(role: 'OWNER', status: 'CONFIRMED', actions: [], delivery: deliveryJson()));
      when(() => harness.repository.announceDelivery(bookingId)).thenAnswer((_) async => Success(Booking.fromJson(
          bookingJson(role: 'OWNER', status: 'CONFIRMED', actions: [], delivery: deliveryJson(status: 'ARRIVED')))));
      await harness.pump(tester, screen);

      await tapVisible(tester, find.text('Je suis arrivé'));
      await tester.tap(find.text('Prévenir le locataire'));
      await tester.pumpAndSettle();

      verify(() => harness.repository.announceDelivery(bookingId)).called(1);
      expect(find.text('Le locataire est prévenu.'), findsOneWidget);
      expect(find.text('Véhicule sur place'), findsOneWidget);
      expect(find.text('Je suis arrivé'), findsNothing);
    });

    testWidgets('the renter confirms once the vehicle is there', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: [], delivery: deliveryJson(status: 'ARRIVED')));
      when(() => harness.repository.confirmDelivery(bookingId)).thenAnswer((_) async => Success(
          Booking.fromJson(bookingJson(status: 'CONFIRMED', actions: [], delivery: deliveryJson(status: 'RECEIVED')))));
      await harness.pump(tester, screen);

      await tapVisible(tester, find.text('Confirmer la livraison'));
      await tester.tap(find.text('Confirmer'));
      await tester.pumpAndSettle();

      expect(find.text('Livraison confirmée.'), findsOneWidget);
      expect(find.text('Véhicule reçu'), findsOneWidget);
    });

    testWidgets('no action before the payment, and the address is hidden from the owner', (tester) async {
      harness.showBooking(bookingJson(role: 'OWNER', delivery: deliveryJson(address: null)));
      await harness.pump(tester, screen);
      await scrollTo(tester, find.text('Livraison prévue'));
      expect(find.text('L’adresse vous est communiquée après le paiement.'), findsOneWidget);
      expect(find.text('Je suis arrivé'), findsNothing);
    });
  });

  testWidgets('the readings of the tracker are shown when the vehicle has one (WF-38)', (tester) async {
    harness.showBooking({...bookingJson(), 'trackerConsentAt': '2026-11-01T09:00:00.000Z'});
    harness.extraOverrides = [
      bookingTrackerProvider(bookingId).overrideWith((ref) async => [
            TrackerAccess(occurredAt: DateTime(2026, 11, 4, 12), purpose: 'LATE_RETURN', byStaff: false),
          ]),
    ];
    await harness.pump(tester, screen);

    await scrollTo(tester, find.text('Traceur du véhicule'));
    expect(find.textContaining('Retour en retard'), findsOneWidget);
  });
}
