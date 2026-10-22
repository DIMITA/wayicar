import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/inspections/domain/inspection.dart';
import 'package:wayicar/features/inspections/domain/inspections_repository.dart';
import 'package:wayicar/features/inspections/presentation/screens/inspection_screen.dart';
import 'package:wayicar/features/inspections/presentation/screens/return_summary_screen.dart';

import '../../../helpers/pump_app.dart';
import '../../../helpers/small_phone.dart';
import '../../bookings/booking_fakes.dart';
import '../../bookings/booking_fixtures.dart';
import '../../bookings/booking_screen_harness.dart';
import '../inspection_fakes.dart';
import '../inspection_fixtures.dart';

/// 1 × 1 transparent PNG: a proof file as the API sends it.
final _png = Uint8List.fromList([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, //
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

void main() {
  setUpAll(() {
    registerBookingFallbacks();
    registerInspectionFallbacks();
  });

  late BookingHarness harness;
  late MockInspectionsRepository inspections;
  late FakePhotoCapture capture;

  setUp(() {
    harness = BookingHarness();
    inspections = MockInspectionsRepository();
    capture = FakePhotoCapture();
    harness.extraOverrides = inspectionOverrides(
      repository: inspections,
      store: InMemoryInspectionLocalStore(),
      capture: capture,
    );
    when(() => inspections.mediaBytes(any())).thenAnswer((_) async => Success(_png));
  });

  void showOverview(Map<String, dynamic> json) =>
      when(() => inspections.overview(bookingId)).thenAnswer((_) async => Success(InspectionOverview.fromJson(json)));

  const departure = InspectionScreen(bookingId: bookingId, phase: InspectionPhase.checkIn);
  const summary = ReturnSummaryScreen(bookingId: bookingId);

  /// Screen 17 as the renter sees it: the owner took 6 photos and validated.
  Map<String, dynamic> screen17({List<String> photographed = const ['FRONT', 'REAR', 'LEFT', 'RIGHT', 'FRONT_RIGHT', 'REAR_LEFT']}) =>
      inspectionJson(
        status: 'PENDING_SIGNATURES',
        photographed: photographed,
        missing: [for (final zone in zones) if (!photographed.contains(zone)) 'PHOTO_$zone'],
        signedBy: const ['OWNER'],
      );

  group('état des lieux de départ (écran 17)', () {
    testWidgets('6 photos sur 8, l’autre partie a validé, il manque l’intérieur et le compteur', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN']));
      showOverview(overviewJson(checkIn: screen17()));
      await harness.pump(tester, departure);

      expect(find.text('Remise du véhicule'), findsOneWidget);
      expect(find.text('6 / 8'), findsOneWidget);
      expect(find.text('Koffi a validé l’état des lieux'), findsWidgets);
      expect(find.text('Il manque : photo Intérieur, photo Compteur.'), findsOneWidget);
      final button = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Valider et prendre le véhicule'));
      expect(button.onPressed, isNull);
    });

    testWidgets('toucher une zone vide ouvre l’appareil photo et envoie la photo', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN']));
      showOverview(overviewJson(checkIn: screen17()));
      when(() => inspections.uploadPhoto(bookingId, InspectionPhase.checkIn, any(), any(), onProgress: any(named: 'onProgress')))
          .thenAnswer((_) async => Success(InspectionMedia.fromJson(mediaJson(id: 'm7', zone: 'INTERIOR'))));
      await harness.pump(tester, departure);

      await tester.tap(find.text('Intérieur'));
      await tester.pumpAndSettle();

      final sent = verify(() => inspections.uploadPhoto(bookingId, InspectionPhase.checkIn, captureAny(), any(),
          onProgress: any(named: 'onProgress'))).captured.single as PendingInspectionPhoto;
      expect(sent.zone, InspectionZone.interior);
    });

    testWidgets('la validation des deux parties démarre la location', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN']));
      showOverview(overviewJson(checkIn: inspectionJson(status: 'PENDING_SIGNATURES', signedBy: const ['OWNER'], canSign: true, version: 9)));
      when(() => inspections.sign(bookingId, InspectionPhase.checkIn, version: 9, position: any(named: 'position')))
          .thenAnswer((_) async => Success(Inspection.fromJson(inspectionJson(status: 'VALIDATED', signedBy: const ['OWNER', 'RENTER']))));
      await harness.pump(tester, departure);

      await tester.tap(find.widgetWithText(FilledButton, 'Valider et prendre le véhicule'));
      await tester.pumpAndSettle();

      expect(find.text(stubFor(AppRoutes.bookingPattern)), findsOneWidget);
    });

    testWidgets('le propriétaire signale une erreur : motif envoyé', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', role: 'OWNER', actions: ['CHECK_IN']));
      showOverview(overviewJson(checkIn: inspectionJson(status: 'PENDING_SIGNATURES', signedBy: const ['RENTER'], canSign: true)));
      when(() => inspections.refuse(bookingId, InspectionPhase.checkIn, any()))
          .thenAnswer((_) async => Success(Inspection.fromJson(inspectionJson(status: 'REFUSED'))));
      await harness.pump(tester, departure);

      await tester.tap(find.text('Signaler une erreur'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).last, 'Le compteur affiche 48 300 km');
      await tester.tap(find.widgetWithText(FilledButton, 'Envoyer'));
      await tester.pumpAndSettle();

      verify(() => inspections.refuse(bookingId, InspectionPhase.checkIn, 'Le compteur affiche 48 300 km')).called(1);
    });

    for (final (name, json) in [
      ('à compléter', inspectionJson(photographed: const [], missing: [for (final zone in zones) 'PHOTO_$zone'], mileageKm: null, fuelLevel: null)),
      ('validé par l’autre partie', screen17()),
      ('refusé', inspectionJson(status: 'REFUSED', refusal: {'party': 'OWNER', 'reason': 'Kilométrage faux', 'refusedAt': '2026-10-24T08:00:00Z'})),
      ('validé', inspectionJson(status: 'VALIDATED', signedBy: const ['OWNER', 'RENTER'], damages: [damageJson()])),
    ]) {
      testWidgets('aucun débordement à 320 px, texte à 200 % : $name', (tester) async {
        harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CHECK_IN']));
        showOverview(overviewJson(checkIn: json));
        await harness.pump(tester, departure);
        await useSmallPhoneWithLargeText(tester);
        await scrollThrough(tester);
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('bilan du retour (écrans 18, 26, 27)', () {
    Map<String, dynamic> completed({String role = 'RENTER'}) =>
        bookingJson(status: 'COMPLETED', role: role, actions: const ['OPEN_DISPUTE'], checkedOutAt: '2026-10-27T16:40:00.000Z');

    testWidgets('retour conforme (écran 18)', (tester) async {
      harness.showBooking(completed());
      showOverview(overviewJson(
        checkIn: inspectionJson(status: 'ARCHIVED'),
        checkOut: inspectionJson(phase: 'CHECK_OUT', status: 'ARCHIVED'),
        report: reportJson(),
      ));
      await harness.pump(tester, summary);

      expect(find.text('Location terminée'), findsOneWidget);
      expect(find.text('580 km parcourus'), findsOneWidget);
      expect(find.text('Aucun nouveau dommage constaté par Koffi.'), findsOneWidget);
      expect(find.text('Accepter les frais'), findsNothing);
    });

    testWidgets('retour avec frais (écran 26) : le locataire les accepte', (tester) async {
      harness.showBooking(completed());
      showOverview(overviewJson(
        checkIn: inspectionJson(status: 'ARCHIVED'),
        checkOut: inspectionJson(phase: 'CHECK_OUT', status: 'VALIDATED'),
        report: reportJson(withFees: true),
      ));
      when(() => inspections.acceptClaim(bookingId)).thenAnswer(
        (_) async => Success(InspectionReport.fromJson(reportJson(withFees: true, claimStatus: 'ACCEPTED', canRespond: false))),
      );
      await harness.pump(tester, summary);

      expect(find.text('2 frais à vérifier avant la clôture'), findsOneWidget);
      expect(find.text('160 km × ${formatFcfa(150)}'), findsOneWidget);
      expect(find.text('Carburant manquant (½ réservoir)'), findsOneWidget);
      await scrollTo(tester, find.text(formatFcfa(64000)));
      expect(find.text(formatFcfa(36000)), findsOneWidget);
      expect(find.text('−${formatFcfa(36000)}'), findsOneWidget);

      await tester.tap(find.widgetWithText(FilledButton, 'Accepter les frais'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilledButton, 'Accepter'));
      await tester.pumpAndSettle();

      verify(() => inspections.acceptClaim(bookingId)).called(1);
      expect(find.text('Frais acceptés.'), findsOneWidget);
    });

    testWidgets('le locataire conteste avec un motif', (tester) async {
      harness.showBooking(completed());
      showOverview(overviewJson(
        checkIn: inspectionJson(status: 'ARCHIVED'),
        checkOut: inspectionJson(phase: 'CHECK_OUT', status: 'VALIDATED'),
        report: reportJson(withFees: true),
      ));
      when(() => inspections.contestClaim(bookingId, any())).thenAnswer(
        (_) async => Success(InspectionReport.fromJson(reportJson(withFees: true, claimStatus: 'CONTESTED', canRespond: false))),
      );
      await harness.pump(tester, summary);

      await tester.tap(find.widgetWithText(OutlinedButton, 'Contester les frais'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).last, 'Le réservoir était à moitié au départ');
      await tester.tap(find.widgetWithText(FilledButton, 'Contester'));
      await tester.pumpAndSettle();

      verify(() => inspections.contestClaim(bookingId, 'Le réservoir était à moitié au départ')).called(1);
      expect(find.text('Frais contestés'), findsOneWidget);
    });

    final damaged = overviewJson(
      checkIn: inspectionJson(status: 'ARCHIVED'),
      checkOut: inspectionJson(
        phase: 'CHECK_OUT',
        status: 'VALIDATED',
        damages: [damageJson(estimatedAmount: 80000, mediaIds: const ['m2'])],
      ),
      report: {
        ...reportJson(withFees: true),
        'lines': [
          {'kind': 'EXTRA_MILEAGE', 'quantity': 160, 'unitAmount': 150, 'amount': 24000, 'drivenKm': 910},
          {'kind': 'FUEL', 'quantity': 2, 'unitAmount': 6000, 'amount': 12000},
          {'kind': 'DAMAGE', 'damageId': 'd1', 'amount': 80000},
        ],
        'totalAmount': 116000,
        'retainedAmount': 100000,
        'refundedAmount': 0,
        'outstandingAmount': 16000,
      },
    );

    testWidgets('dommage signalé (écran 27) et frais au-delà de la caution', (tester) async {
      harness.showBooking(completed());
      showOverview(damaged);
      await harness.pump(tester, summary);

      expect(find.text('Rayure ou choc · Arrière'), findsWidgets);
      expect(find.text('Rayure de 15 cm sur le pare-chocs arrière'), findsOneWidget);
      await scrollTo(tester, find.textContaining('restent dus'));
      expect(find.textContaining('${formatFcfa(16000)} restent dus'), findsOneWidget);
    });

    for (final (name, json, role) in [
      ('sans frais, propriétaire', overviewJson(checkIn: inspectionJson(status: 'ARCHIVED'), checkOut: inspectionJson(phase: 'CHECK_OUT', status: 'ARCHIVED'), report: reportJson()), 'OWNER'),
      ('frais et dommage, locataire', damaged, 'RENTER'),
    ]) {
      testWidgets('aucun débordement à 320 px, texte à 200 % : $name', (tester) async {
        harness.showBooking(completed(role: role));
        showOverview(json);
        await harness.pump(tester, summary);
        await useSmallPhoneWithLargeText(tester);
        await scrollThrough(tester);
        expect(tester.takeException(), isNull);
      });
    }
  });
}
