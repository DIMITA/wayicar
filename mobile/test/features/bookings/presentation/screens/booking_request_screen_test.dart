import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_repository.dart';
import 'package:wayicar/features/bookings/presentation/booking_request_controller.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_request_screen.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/pump_app.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;

  final start = DateTime.utc(2026, 11, 2, 9);
  final end = DateTime.utc(2026, 11, 4, 9);
  final screen = BookingRequestScreen(vehicleId: 'v1', startAt: start, endAt: end);
  final stubs = [AppRoutes.bookingPattern, AppRoutes.bookingProgressPattern, AppRoutes.bookingPaymentPattern, AppRoutes.kyc, AppRoutes.profileEdit];

  void quote(Map<String, dynamic> json) => when(() => harness.repository.quote(
        vehicleId: any(named: 'vehicleId'),
        startAt: any(named: 'startAt'),
        endAt: any(named: 'endAt'),
        options: any(named: 'options'),
      )).thenAnswer((_) async => Success(BookingQuote.fromJson(json)));

  setUp(() {
    harness = BookingHarness();
    quote(bookingQuoteJson());
  });

  FilledButton submitButton(WidgetTester tester, String label) =>
      tester.widget<FilledButton>(find.widgetWithText(FilledButton, label));

  Future<void> acceptTerms(WidgetTester tester) =>
      tapVisible(tester, find.text('J’accepte les conditions de location et la politique d’annulation.'));

  testWidgets('shows the price with the deposit and the cancellation policy', (tester) async {
    await harness.pump(tester, screen, stubs: stubs);

    expect(find.textContaining('Toyota RAV4'), findsOneWidget);
    expect(find.text('Caution (restituée après la location)'), findsOneWidget);
    expect(find.text(formatFcfa(170000)), findsOneWidget);
    await scrollTo(tester, find.text('Politique modérée'));
    expect(find.textContaining('Jusqu’à 5 jours avant le départ'), findsOneWidget);
  });

  testWidgets('shows the vehicle, the dates and the price as Figma 08', (tester) async {
    await harness.pump(tester, screen, stubs: stubs);

    expect(find.text('Awa · Fidjrossè, Cotonou'), findsOneWidget);
    expect(find.text('Lundi 2 novembre · 10:00'), findsOneWidget, reason: 'vehicle time, UTC+1');
    expect(find.text('Mercredi 4 novembre · 10:00'), findsOneWidget);
    expect(find.text('${formatFcfa(35000)} × 2 jours'), findsOneWidget);
    expect(find.text('À payer après accord'), findsOneWidget);
    expect(find.textContaining('Aucun paiement maintenant. Awa a 2\u00a0h pour accepter'), findsOneWidget);
  });

  testWidgets('nothing leaves before the terms are accepted: the button leads to them', (tester) async {
    await harness.pump(tester, screen, stubs: stubs);

    await tester.tap(find.widgetWithText(FilledButton, 'Envoyer la demande'));
    await tester.pumpAndSettle();

    verifyNever(() => harness.repository.create(any()));
    expect(find.text('Acceptez les conditions de location pour envoyer la demande.'), findsOneWidget);
    expect(find.byType(CheckboxListTile).hitTestable(), findsOneWidget);
  });

  testWidgets('sends the request and shows its progress', (tester) async {
    when(() => harness.repository.create(any())).thenAnswer((_) async => Success(sampleBooking()));
    await harness.pump(tester, screen, stubs: stubs);

    await scrollTo(tester, find.byType(TextField));
    await tester.enterText(find.byType(TextField), 'J’arrive de l’aéroport.');
    await acceptTerms(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Envoyer la demande'));
    await tester.pumpAndSettle();

    final draft = verify(() => harness.repository.create(captureAny())).captured.single as BookingDraft;
    expect(draft.expectedTotalAmount, 170000);
    expect(draft.message, 'J’arrive de l’aéroport.');
    expect(find.text(stubFor(AppRoutes.bookingProgressPattern)), findsOneWidget);
  });

  testWidgets('an instant booking goes straight to the payment', (tester) async {
    quote(bookingQuoteJson(instantBooking: true));
    when(() => harness.repository.create(any()))
        .thenAnswer((_) async => Success(Booking.fromJson(bookingJson(status: 'PENDING_PAYMENT', instantBooking: true))));
    await harness.pump(tester, screen, stubs: stubs);

    await acceptTerms(tester);
    await tester.tap(find.widgetWithText(FilledButton, 'Réserver et payer'));
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.bookingPaymentPattern)), findsOneWidget);
  });

  testWidgets('a new price is shown and confirmed before sending again', (tester) async {
    when(() => harness.repository.create(any())).thenAnswer((_) async => Failure(bookingFailure(
          priceChangedCode,
          'Le prix a changé.',
          details: {'totalAmount': 180000},
        )));
    await harness.pump(tester, screen, stubs: stubs);
    await acceptTerms(tester);
    quote(bookingQuoteJson(rental: 80000));

    await tester.tap(find.widgetWithText(FilledButton, 'Envoyer la demande'));
    await tester.pumpAndSettle();

    expect(find.text('Le prix a changé'), findsOneWidget);
    expect(find.textContaining('Nouveau total : ${formatFcfa(180000)}'), findsOneWidget);
    when(() => harness.repository.create(any())).thenAnswer((_) async => Success(sampleBooking()));
    await tester.tap(find.text('Envoyer à ce prix'));
    await tester.pumpAndSettle();

    final drafts = verify(() => harness.repository.create(captureAny())).captured.cast<BookingDraft>();
    expect(drafts.map((draft) => draft.expectedTotalAmount), [170000, 180000]);
    expect(find.text(stubFor(AppRoutes.bookingProgressPattern)), findsOneWidget);
  });

  testWidgets('an unverified identity is explained, with the way to verify it', (tester) async {
    harness.user = sampleUser();
    await harness.pump(tester, screen, stubs: stubs);

    expect(find.text('Vérifiez votre identité'), findsOneWidget);
    await acceptTerms(tester);
    expect(submitButton(tester, 'Envoyer la demande').onPressed, isNull);

    await tester.drag(find.byType(Scrollable).first, const Offset(0, 2000));
    await tester.pumpAndSettle();
    await tapVisible(tester, find.text('Vérifier mon identité'));
    expect(find.text(stubFor(AppRoutes.kyc)), findsOneWidget);
  });

  testWidgets('a missing profile field comes first', (tester) async {
    harness.user = AppUser.fromJson({...userJson(), 'address': null});
    await harness.pump(tester, screen, stubs: stubs);

    expect(find.text('Complétez votre profil'), findsOneWidget);
    expect(find.textContaining('Informations manquantes : adresse.'), findsOneWidget);
  });

  testWidgets('dates already booked cannot be requested', (tester) async {
    quote(bookingQuoteJson(available: false, reasons: ['BOOKED']));
    await harness.pump(tester, screen, stubs: stubs);

    expect(find.textContaining('Déjà réservé sur ces dates'), findsOneWidget);
  });

  testWidgets('without dates, the renter chooses them first', (tester) async {
    harness.pickedPeriod = null;
    await harness.pump(tester, const BookingRequestScreen(vehicleId: 'v1'), stubs: stubs);

    expect(find.textContaining('Choisissez vos dates et heures'), findsOneWidget);
    verifyNever(() => harness.repository.quote(
          vehicleId: any(named: 'vehicleId'),
          startAt: any(named: 'startAt'),
          endAt: any(named: 'endAt'),
          options: any(named: 'options'),
        ));
  });
}
