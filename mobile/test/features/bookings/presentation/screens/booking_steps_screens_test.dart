import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/domain/booking_repository.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_change_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_history_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/cancel_booking_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/dispute_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/handover_screen.dart';

import '../../../../helpers/pump_app.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';

void main() {
  setUpAll(registerBookingFallbacks);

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

      expect(find.text('Location (50 %)'), findsOneWidget);
      expect(find.text(formatFcfa(135000)), findsOneWidget);
      final cancel = tester.widget<OutlinedButton>(find.widgetWithText(OutlinedButton, 'Annuler la réservation'));
      expect(cancel.onPressed, isNull, reason: 'a reason is required');

      await tapVisible(tester, find.text('Changement de programme'));
      await tester.tap(find.widgetWithText(OutlinedButton, 'Annuler la réservation'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Annuler la réservation'));
      await tester.pumpAndSettle();

      verify(() => harness.repository.cancel(bookingId, reason: CancellationReason.changeOfPlans, message: '')).called(1);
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
      expect(find.text('Changement de programme'), findsNothing);
    });
  });

  group('handover', () {
    testWidgets('the renter validates the owner readings as they are', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN'], checkIn: handoverJson()));
      when(() => harness.repository.checkIn(bookingId, any()))
          .thenAnswer((_) async => Success(Booking.fromJson(bookingJson(status: 'IN_PROGRESS', actions: []))));
      await harness.pump(tester, const HandoverScreen(bookingId: bookingId, step: HandoverStep.checkIn));

      expect(find.textContaining('Koffi a saisi les relevés de départ'), findsOneWidget);
      expect(find.text('Carburant ou batterie : 75 %'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Valider les relevés'));
      await tester.pumpAndSettle();

      final readings = verify(() => harness.repository.checkIn(bookingId, captureAny())).captured.single as HandoverReadings;
      expect([readings.mileageKm, readings.fuelLevelPercent], [85000, 75]);
    });

    testWidgets('a missing prerequisite is explained', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN']));
      when(() => harness.repository.checkIn(bookingId, any())).thenAnswer((_) async => Failure(
            bookingFailure('CONTRACT_NOT_SIGNED', 'Le contrat doit être signé par les deux parties.'),
          ));
      await harness.pump(tester, const HandoverScreen(bookingId: bookingId, step: HandoverStep.checkIn));

      await tester.tap(find.widgetWithText(FilledButton, 'Envoyer les relevés'));
      await tester.pumpAndSettle();
      expect(find.text('Saisissez le kilométrage.'), findsOneWidget);

      await tester.enterText(find.byType(TextField).first, '85000');
      await tester.tap(find.widgetWithText(FilledButton, 'Envoyer les relevés'));
      await tester.pumpAndSettle();
      await scrollTo(tester, find.text('Le contrat doit être signé par les deux parties.'));

      expect(find.text('Ce pré-requis doit être rempli avant le check-in.'), findsOneWidget);
    });

    testWidgets('shows the requirements before any attempt and waits for them', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN'], checkInRequirements: [
        requirementJson('CHECK_IN_WINDOW_OPEN', met: false, availableAt: '2026-11-01T21:00:00.000Z',
            message: 'Le check-in ouvre 12 h avant le départ.'),
        requirementJson('CONTRACT_SIGNED', met: false,
            message: 'Le contrat et ses avenants doivent être signés par les deux parties.'),
        requirementJson('INSPECTION_COMPLETE', message: 'L’état des lieux de départ doit être complet.'),
      ]));
      await harness.pump(tester, const HandoverScreen(bookingId: bookingId, step: HandoverStep.checkIn));

      expect(find.text('Le check-in ouvre 12 h avant le départ.'), findsOneWidget);
      expect(find.textContaining('Possible à partir du 1 nov. 2026 à 22h00'), findsOneWidget);
      expect(find.text('Le contrat et ses avenants doivent être signés par les deux parties.'), findsOneWidget);
      expect(find.text('L’état des lieux de départ doit être complet.'), findsOneWidget);
      expect(find.text('Ouvrir le contrat à signer'), findsOneWidget);
      final send = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Envoyer les relevés'));
      expect(send.onPressed, isNull);
    });

    testWidgets('all requirements met: the readings can be sent', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN'], checkInRequirements: [
        requirementJson('CHECK_IN_WINDOW_OPEN'),
        requirementJson('CONTRACT_SIGNED'),
      ]));
      await harness.pump(tester, const HandoverScreen(bookingId: bookingId, step: HandoverStep.checkIn));

      expect(find.text('Ouvrir le contrat à signer'), findsNothing);
      final send = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Envoyer les relevés'));
      expect(send.onPressed, isNotNull);
    });

    testWidgets('the check-out may report a damage', (tester) async {
      harness.showBooking(bookingJson(status: 'IN_PROGRESS', actions: ['CHECK_OUT']));
      when(() => harness.repository.checkOut(bookingId, any()))
          .thenAnswer((_) async => Success(Booking.fromJson(bookingJson(status: 'IN_PROGRESS', actions: []))));
      await harness.pump(tester, const HandoverScreen(bookingId: bookingId, step: HandoverStep.checkOut));

      await tester.enterText(find.byType(TextField).first, '85400');
      await tapVisible(tester, find.text('Je signale un dommage'));
      await tester.tap(find.widgetWithText(FilledButton, 'Envoyer les relevés'));
      await tester.pumpAndSettle();

      final readings = verify(() => harness.repository.checkOut(bookingId, captureAny())).captured.single as HandoverReadings;
      expect(readings.damageReported, isTrue);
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

      await tester.tap(find.text('Choisir'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Envoyer la demande'));
      await tester.pumpAndSettle();

      verify(() => harness.repository.requestChange(bookingId,
          startAt: null, endAt: DateTime.utc(2026, 11, 5, 9), message: '')).called(1);
      expect(find.text(stubFor(AppRoutes.bookingPaymentPattern)), findsOneWidget);
    });

    testWidgets('the owner may only extend', (tester) async {
      harness.showBooking(bookingJson(role: 'OWNER', status: 'CONFIRMED', actions: ['REQUEST_CHANGE']));
      await harness.pump(tester, const BookingChangeScreen(bookingId: bookingId));

      expect(find.text('Changer les dates'), findsNothing);
    });

    testWidgets('an earlier return is refused on the phone', (tester) async {
      harness.showBooking(bookingJson(status: 'IN_PROGRESS', actions: ['REQUEST_CHANGE']));
      harness.pickedReturn = DateTime.utc(2026, 11, 3, 9);
      await harness.pump(tester, const BookingChangeScreen(bookingId: bookingId));

      await tester.tap(find.text('Choisir'));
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
