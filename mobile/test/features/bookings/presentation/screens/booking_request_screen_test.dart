import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_delivery.dart';
import 'package:wayicar/features/bookings/domain/booking_repository.dart';
import 'package:wayicar/features/bookings/presentation/booking_request_controller.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_request_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/delivery_place_screen.dart';
import 'package:wayicar/features/search/domain/catalog_vehicle.dart';
import 'package:wayicar/shared/models/app_user.dart';
import 'package:wayicar/shared/models/geo_point.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/pump_app.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';
import '../../../search/search_fixtures.dart';
import 'package:wayicar/features/companies/domain/company.dart';
import 'package:wayicar/features/companies/presentation/companies_providers.dart';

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

    await scrollTo(tester, find.byType(TextField).last);
    await tester.enterText(find.byType(TextField).last, 'J’arrive de l’aéroport.');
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

  group('delivery (WF-35)', () {
    const place = DeliveryRequest(kind: DeliveryPlace.airport, address: 'Hall B', position: GeoPoint(6.36, 2.38));

    void offerDelivery() => when(() => harness.search.vehicle(any())).thenAnswer((_) async => Success(
          CatalogVehicle.fromJson(publicVehicleJson(delivery: {'radiusKm': 15, 'baseFee': 2000, 'feePerKm': 300})),
        ));

    void quoteWithDelivery() => when(() => harness.repository.quote(
          vehicleId: any(named: 'vehicleId'),
          startAt: any(named: 'startAt'),
          endAt: any(named: 'endAt'),
          options: any(named: 'options'),
          delivery: place,
        )).thenAnswer((_) async => Success(BookingQuote.fromJson(bookingQuoteJson(rental: 73200))));

    testWidgets('is not proposed when the owner does not deliver', (tester) async {
      await harness.pump(tester, screen, stubs: stubs);
      expect(find.text('Me faire livrer'), findsNothing);
    });

    testWidgets('adds the fee to the price, then can be removed', (tester) async {
      offerDelivery();
      quoteWithDelivery();
      harness.extraOverrides = [
        deliveryPlacePickerProvider.overrideWithValue(
          (context, {required offer, required vehicle, initial}) async => place,
        ),
      ];
      await harness.pump(tester, screen, stubs: stubs);

      expect(find.text('Jusqu’à 15 km. ${formatFcfa(2000)}, puis ${formatFcfa(300)} par km.'), findsOneWidget);
      await tapVisible(tester, find.text('Me faire livrer'));
      expect(find.text('Hall B'), findsOneWidget);
      expect(find.text(formatFcfa(173200)), findsOneWidget);

      await tapVisible(tester, find.text('Récupérer le véhicule sur place'));
      expect(find.text('Hall B'), findsNothing);
      expect(find.text(formatFcfa(170000)), findsOneWidget);
    });

    testWidgets('the request carries the place', (tester) async {
      offerDelivery();
      quoteWithDelivery();
      when(() => harness.repository.create(any())).thenAnswer((_) async => Success(sampleBooking()));
      harness.extraOverrides = [
        deliveryPlacePickerProvider.overrideWithValue(
          (context, {required offer, required vehicle, initial}) async => place,
        ),
      ];
      await harness.pump(tester, screen, stubs: stubs);
      await tapVisible(tester, find.text('Me faire livrer'));
      await acceptTerms(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Envoyer la demande'));
      await tester.pumpAndSettle();

      final draft = verify(() => harness.repository.create(captureAny())).captured.single as BookingDraft;
      expect(draft.delivery, place);
      expect(draft.expectedTotalAmount, 173200);
    });
  });

  group('promo code, company, tracker', () {
    void quoteWith(String? code, Result<BookingQuote> result) => when(() => harness.repository.quote(
          vehicleId: any(named: 'vehicleId'),
          startAt: any(named: 'startAt'),
          endAt: any(named: 'endAt'),
          options: any(named: 'options'),
          promoCode: code,
        )).thenAnswer((_) async => result);

    Map<String, dynamic> quoted({String? code, int rental = 70000, bool tracker = false}) {
      final json = bookingQuoteJson(rental: rental);
      return {
        ...json,
        'trackerActive': tracker,
        'quote': {
          ...json['quote'] as Map<String, dynamic>,
          if (code != null) 'promoCode': {'code': code, 'percent': 10},
        },
      };
    }

    Future<BookingDraft> sent(WidgetTester tester) async {
      await tester.tap(find.widgetWithText(FilledButton, 'Envoyer la demande'));
      await tester.pumpAndSettle();
      return verify(() => harness.repository.create(captureAny())).captured.single as BookingDraft;
    }

    testWidgets('a code lowers the price and leaves with the request', (tester) async {
      when(() => harness.repository.create(any())).thenAnswer((_) async => Success(sampleBooking()));
      quoteWith('ETE10', Success(BookingQuote.fromJson(quoted(code: 'ETE10', rental: 63000))));
      await harness.pump(tester, screen, stubs: stubs);
      await scrollTo(tester, find.text('Appliquer le code'));
      await tester.enterText(find.widgetWithText(TextField, '').first, 'ete10');
      await tapVisible(tester, find.text('Appliquer le code'));
      expect(find.text('ETE10 est appliqué à votre prix.'), findsOneWidget);
      await acceptTerms(tester);
      final draft = await sent(tester);
      expect((draft.promoCode, draft.expectedTotalAmount), ('ETE10', 163000));
    });

    testWidgets('a refused or useless code changes nothing', (tester) async {
      quoteWith('FAUX', Failure(bookingFailure(promoCodeInvalidCode, 'Ce code promo n’est pas valable.')));
      quoteWith('PETIT', Success(BookingQuote.fromJson(quoted())));
      await harness.pump(tester, screen, stubs: stubs);
      await scrollTo(tester, find.text('Appliquer le code'));
      await tester.enterText(find.widgetWithText(TextField, '').first, 'FAUX');
      await tapVisible(tester, find.text('Appliquer le code'));
      expect(find.text('Ce code promo n’est pas valable.'), findsOneWidget);
      await tester.enterText(find.widgetWithText(TextField, 'FAUX'), 'PETIT');
      await tapVisible(tester, find.text('Appliquer le code'));
      expect(find.text(promoCodeUselessMessage), findsOneWidget);
    });

    testWidgets('the tracker is accepted before anything leaves', (tester) async {
      when(() => harness.repository.create(any())).thenAnswer((_) async => Success(sampleBooking()));
      quote(quoted(tracker: true));
      await harness.pump(tester, screen, stubs: stubs);
      await acceptTerms(tester);
      await tester.tap(find.widgetWithText(FilledButton, 'Envoyer la demande'));
      await tester.pumpAndSettle();
      verifyNever(() => harness.repository.create(any()));
      expect(find.text(trackerConsentMessage), findsOneWidget);
      await tapVisible(tester, find.text(trackerConsentText));
      // The message leaves the button.
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect((await sent(tester)).trackerConsent, isTrue);
    });

    testWidgets('books for an active company only', (tester) async {
      when(() => harness.repository.create(any())).thenAnswer((_) async => Success(sampleBooking()));
      CompanyMembership member(String id, CompanyStatus status) => CompanyMembership(
            memberId: 'm$id',
            companyId: id,
            companyName: 'Société $id',
            companyStatus: status,
            role: CompanyRole.driver,
            isActive: true,
          );
      harness.extraOverrides = [
        myCompaniesProvider.overrideWith((ref) async => [
              member('A', CompanyStatus.active),
              member('B', CompanyStatus.pending),
            ]),
      ];
      await harness.pump(tester, screen, stubs: stubs);
      await tapVisible(tester, find.text('Société A'));
      expect(find.text('Société B'), findsNothing);
      await acceptTerms(tester);
      expect((await sent(tester)).companyId, 'A');
    });
  });
}
