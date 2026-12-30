import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_change_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_history_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/cancel_booking_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/dispute_screen.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';

import '../../../../helpers/pump_app.dart';
import '../../../search/search_fakes.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';

void main() {
  setUpAll(() {
    registerBookingFallbacks();
    registerSearchFallbacks();
  });

  late BookingHarness harness;

  setUp(() => harness = BookingHarness());

  group('cancellation', () {
    const screen = CancelBookingScreen(bookingId: bookingId);

    setUp(() {
      when(() => harness.repository.cancellationEstimate(bookingId))
          .thenAnswer((_) async => Success(CancellationEstimate.fromJson(estimateJson())));
    });

    testWidgets('shows the refund, then cancels with a reason', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CANCEL'], paidAmount: 170000));
      when(() => harness.repository.cancel(bookingId, reason: any(named: 'reason'), message: any(named: 'message')))
          .thenAnswer((_) async => Success(Booking.fromJson(bookingJson(status: 'CANCELLED', actions: []))));
      await harness.pump(tester, screen);

      expect(find.text('Location (50\u00a0%)'), findsOneWidget);
      expect(find.text(formatFcfa(135000)), findsOneWidget);
      expect(find.text('Votre cas'), findsOneWidget);

      await tapVisible(tester, find.text('Mes plans ont changé'));
      await tester.tap(find.widgetWithText(OutlinedButton, 'Annuler la réservation'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(DangerButton, 'Annuler la réservation').last);
      await tester.pumpAndSettle();

      verify(() => harness.repository.cancel(bookingId, reason: CancellationReason.changeOfPlans, message: '')).called(1);
    });

    testWidgets('the reason is optional for the renter, « Trop cher » goes in the message', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CANCEL'], paidAmount: 170000));
      when(() => harness.repository.cancel(bookingId, reason: any(named: 'reason'), message: any(named: 'message')))
          .thenAnswer((_) async => Success(Booking.fromJson(bookingJson(status: 'CANCELLED', actions: []))));
      await harness.pump(tester, screen);

      await tapVisible(tester, find.text('Trop cher'));
      await tester.tap(find.widgetWithText(OutlinedButton, 'Annuler la réservation'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(DangerButton, 'Annuler la réservation').last);
      await tester.pumpAndSettle();

      verify(() => harness.repository.cancel(bookingId, reason: CancellationReason.other, message: 'Trop cher'))
          .called(1);
    });

    testWidgets('« Garder ma réservation » cancels nothing', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CANCEL'], paidAmount: 170000));
      await harness.pump(tester, screen);

      await tester.tap(find.text('Garder ma réservation'));
      await tester.pumpAndSettle();
      verifyNever(
          () => harness.repository.cancel(bookingId, reason: any(named: 'reason'), message: any(named: 'message')));
      expect(find.text(stubFor(AppRoutes.bookingPattern)), findsOneWidget);
    });

    testWidgets('before payment, nothing to refund', (tester) async {
      harness.showBooking(bookingJson(actions: ['CANCEL']));
      await harness.pump(tester, screen);

      expect(find.textContaining('aucun remboursement n’est nécessaire'), findsOneWidget);
    });

    testWidgets('the owner sees the reasons that fit him', (tester) async {
      harness.showBooking(bookingJson(role: 'OWNER', status: 'CONFIRMED', actions: ['CANCEL']));
      await harness.pump(tester, screen);

      await scrollTo(tester, find.text('Locataire injoignable'));
      final cancel = tester.widget<OutlinedButton>(find.widgetWithText(OutlinedButton, 'Annuler la réservation'));
      expect(cancel.onPressed, isNull, reason: 'an owner owes a reason');
      expect(find.text('Mes plans ont changé'), findsNothing);
    });
  });

  group('change', () {
    testWidgets('the renter extends, then pays the extra amount', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['REQUEST_CHANGE']));
      harness.pickedReturn = DateTime.utc(2026, 11, 5, 9);
      when(() => harness.repository.requestChange(bookingId,
              startAt: any(named: 'startAt'), endAt: any(named: 'endAt'), message: any(named: 'message')))
          .thenAnswer((_) async => Success(BookingChange.fromJson(changeJson(status: 'PENDING_PAYMENT'))));
      await harness.pump(
        tester,
        const BookingChangeScreen(bookingId: bookingId),
        stubs: [AppRoutes.bookingPaymentPattern],
      );

      await tester.tap(find.text('Autre date'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Demander la prolongation'));
      await tester.pumpAndSettle();

      verify(() => harness.repository.requestChange(bookingId,
          startAt: null, endAt: DateTime.utc(2026, 11, 5, 9), message: '')).called(1);
      expect(find.text(stubFor(AppRoutes.bookingPaymentPattern)), findsOneWidget);
    });

    testWidgets('the owner may only extend', (tester) async {
      harness.showBooking(bookingJson(role: 'OWNER', status: 'CONFIRMED', actions: ['REQUEST_CHANGE']));
      await harness.pump(tester, const BookingChangeScreen(bookingId: bookingId));

      expect(find.text('Changer aussi le départ'), findsNothing);
      expect(find.text('À payer après accord'), findsNothing, reason: 'the renter pays');
    });

    testWidgets('one more day is proposed, its price and the calendar follow the choice', (tester) async {
      harness.showBooking(bookingJson(status: 'IN_PROGRESS', actions: ['REQUEST_CHANGE']));
      harness.showExtension(busyFrom: DateTime.utc(2026, 11, 7, 8));
      await harness.pump(tester, const BookingChangeScreen(bookingId: bookingId));

      expect(find.text('Jeudi 5 novembre · 10:00'), findsOneWidget);
      expect(find.text('Le véhicule est libre jusqu’au 6 novembre.'), findsOneWidget);
      expect(find.text('À payer après accord'), findsOneWidget);
      expect(find.textContaining('Caution'), findsNothing, reason: 'already held');

      await tester.tap(find.text('+3\u00a0jours'));
      await tester.pumpAndSettle();
      expect(find.text('Samedi 7 novembre · 10:00'), findsOneWidget);
      expect(find.text('Le véhicule est réservé à partir du 7 novembre.'), findsOneWidget);
    });

    testWidgets('before departure the renter may also move the start', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['REQUEST_CHANGE']));
      await harness.pump(tester, const BookingChangeScreen(bookingId: bookingId));

      await tapVisible(tester, find.text('Changer aussi le départ'));
      expect(find.text('Nouvelles dates'), findsOneWidget);
      final send = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Envoyer la demande'));
      expect(send.onPressed, isNull, reason: 'no dates chosen yet');
    });

    testWidgets('an earlier return is refused on the phone', (tester) async {
      harness.showBooking(bookingJson(status: 'IN_PROGRESS', actions: ['REQUEST_CHANGE']));
      harness.pickedReturn = DateTime.utc(2026, 11, 3, 9);
      await harness.pump(tester, const BookingChangeScreen(bookingId: bookingId));

      await tester.tap(find.text('Autre date'));
      await tester.pumpAndSettle();

      expect(find.textContaining('Choisissez un retour après le'), findsOneWidget);
    });
  });

  testWidgets('a dispute needs a type and a description', (tester) async {
    harness.showBooking(bookingJson(status: 'COMPLETED', actions: ['OPEN_DISPUTE']));
    when(() => harness.repository.openDispute(bookingId,
            reason: any(named: 'reason'), description: any(named: 'description')))
        .thenAnswer((_) async => Success(Booking.fromJson(bookingJson(status: 'DISPUTED', actions: []))));
    await harness.pump(tester, const DisputeScreen(bookingId: bookingId));

    await tapVisible(tester, find.text('Dommages sur le véhicule'));
    await tester.tap(find.widgetWithText(FilledButton, 'Signaler le problème'));
    await tester.pumpAndSettle();
    expect(find.text('Décrivez le problème rencontré.'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'Rétroviseur cassé');
    await tester.tap(find.widgetWithText(FilledButton, 'Signaler le problème'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Signaler'));
    await tester.pumpAndSettle();

    verify(() => harness.repository.openDispute(bookingId,
        reason: DisputeReason.damage, description: 'Rétroviseur cassé')).called(1);
  });

  testWidgets('the history lists every event', (tester) async {
    when(() => harness.repository.events(bookingId)).thenAnswer((_) async => Success([
          BookingEvent.fromJson(eventJson()),
          BookingEvent.fromJson(eventJson(id: 'e2', type: 'ACCEPT', toStatus: 'PENDING_PAYMENT')),
        ]));
    await harness.pump(tester, const BookingHistoryScreen(bookingId: bookingId));

    expect(find.text('Demande envoyée'), findsOneWidget);
    expect(find.text('Demande acceptée'), findsOneWidget);
  });
}
