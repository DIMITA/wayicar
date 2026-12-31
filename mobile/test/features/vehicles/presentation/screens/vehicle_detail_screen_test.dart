import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_detail_screen.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_section_edit_screen.dart';

import '../../../../helpers/pump_app.dart';
import '../../vehicle_fakes.dart';
import '../../vehicle_fixtures.dart';
import '../../vehicle_screen_harness.dart';

void main() {
  setUpAll(registerVehicleFallbacks);

  late VehicleHarness harness;

  setUp(() => harness = VehicleHarness());

  Future<void> pump(WidgetTester tester, Map<String, dynamic> json) {
    harness.showVehicle(Vehicle.fromJson(json));
    return harness.pump(
      tester,
      const VehicleDetailScreen(vehicleId: 'v1'),
      stubs: [
        AppRoutes.vehicleSection('v1', 'pricing'),
        AppRoutes.vehiclePhotos('v1'),
        AppRoutes.vehicleDocuments('v1'),
        AppRoutes.vehicleCalendar('v1'),
        AppRoutes.vehiclePriceRules('v1'),
        AppRoutes.vehicleMaintenance('v1'),
        AppRoutes.vehicleHistory('v1'),
      ],
    );
  }

  testWidgets('a draft shows what is left to do and cannot be submitted yet', (tester) async {
    await pump(tester, vehicleJson());

    expect(find.text('Toyota Corolla · 2019'), findsWidgets);
    expect(find.text(VehicleStatus.draft.label), findsOneWidget);
    expect(find.text('Prix journalier'), findsOneWidget);
    expect(find.text('Ajoutez 4 photos (5 minimum)'), findsOneWidget);
    final submit = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Soumettre à validation'));
    expect(submit.onPressed, isNull);

    await tapVisible(tester, find.text('Prix journalier'));
    expect(find.text(stubFor(AppRoutes.vehicleSection('v1', 'pricing'))), findsOneWidget);
  });

  testWidgets('a complete draft is submitted for review', (tester) async {
    when(() => harness.repository.submit('v1'))
        .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(status: 'PENDING_REVIEW'))));
    await pump(tester, vehicleJson(readiness: readyReadiness()));

    await tapVisible(tester, find.text('Soumettre à validation'));

    verify(() => harness.repository.submit('v1')).called(1);
    expect(find.text('En cours de validation'), findsOneWidget);
    expect(find.text('Soumettre à validation'), findsNothing);
  });

  testWidgets('shows the moderator’s requested changes', (tester) async {
    await pump(
      tester,
      vehicleJson(
        status: 'CHANGES_REQUESTED',
        decision: {'code': 'PHOTOS_NON_COMPLIANT', 'message': 'Photos non conformes.', 'comment': 'Photos floues.'},
      ),
    );

    expect(find.text('Corrections demandées'), findsWidgets);
    expect(find.text('Photos non conformes.'), findsOneWidget);
    expect(find.text('« Photos floues. »'), findsOneWidget);
  });

  testWidgets('a suspension for expired documents leads to the documents', (tester) async {
    await pump(
      tester,
      vehicleJson(
        status: 'SUSPENDED',
        decision: {'code': 'DOCUMENTS_EXPIRED', 'message': 'Documents expirés.', 'comment': null},
      ),
    );

    expect(find.text('Archiver le véhicule'), findsNothing);
    expect(find.text('Supprimer le véhicule'), findsNothing);
    await tapVisible(tester, find.text('Déposer le nouveau document'));
    expect(find.text(stubFor(AppRoutes.vehicleDocuments('v1'))), findsOneWidget);
  });

  testWidgets('opens the availability tools of a published listing', (tester) async {
    await pump(tester, vehicleJson(status: 'PUBLISHED'));

    await tapVisible(tester, find.text('Calendrier'));
    expect(find.text(stubFor(AppRoutes.vehicleCalendar('v1'))), findsOneWidget);
  });

  testWidgets('archives after confirmation', (tester) async {
    when(() => harness.repository.archive('v1'))
        .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(status: 'ARCHIVED'))));
    await pump(tester, vehicleJson(status: 'PUBLISHED'));

    await tapVisible(tester, find.text('Archiver le véhicule'));
    expect(find.text('Archiver ce véhicule ?'), findsOneWidget);
    await tapVisible(tester, find.text('Archiver'));

    verify(() => harness.repository.archive('v1')).called(1);
    expect(find.text('Restaurer le véhicule'), findsOneWidget);
    expect(find.text('Calendrier'), findsNothing);
  });

  testWidgets('pauses an online listing, then puts it back online', (tester) async {
    when(() => harness.repository.pause('v1'))
        .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(status: 'PAUSED'))));
    when(() => harness.repository.resume('v1'))
        .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(status: 'PUBLISHED'))));
    await pump(tester, vehicleJson(status: 'PUBLISHED'));

    await tapVisible(tester, find.text('Mettre en pause'));
    expect(find.text('Mettre l’annonce en pause ?'), findsOneWidget);
    await tapVisible(tester, find.text('Mettre en pause').last);
    verify(() => harness.repository.pause('v1')).called(1);

    await tapVisible(tester, find.text('Remettre en ligne'));
    verify(() => harness.repository.resume('v1')).called(1);
    expect(find.text('Mettre en pause'), findsOneWidget);
  });

  testWidgets('shows the refusal of the API', (tester) async {
    when(() => harness.repository.archive('v1')).thenAnswer((_) async => Failure(apiFailure(
          'VEHICLE_HAS_ACTIVE_BOOKINGS',
          'Ce véhicule a une réservation en cours ou à venir : il ne peut pas être archivé ni supprimé.',
        )));
    await pump(tester, vehicleJson(status: 'PUBLISHED'));

    await tapVisible(tester, find.text('Archiver le véhicule'));
    await tapVisible(tester, find.text('Archiver'));

    expect(find.textContaining('réservation en cours ou à venir'), findsOneWidget);
  });

  testWidgets('restores an archived vehicle', (tester) async {
    when(() => harness.repository.restore('v1')).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
    await pump(tester, vehicleJson(status: 'ARCHIVED'));

    await tapVisible(tester, find.text('Restaurer le véhicule'));

    verify(() => harness.repository.restore('v1')).called(1);
    await tester.scrollUntilVisible(find.text('Archiver le véhicule'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('Restaurer le véhicule'), findsNothing);
  });

  group('section edit', () {
    Future<void> pumpEdit(WidgetTester tester, VehicleSection section, {String status = 'DRAFT'}) {
      harness.showVehicle(Vehicle.fromJson(vehicleJson(status: status)));
      return harness.pump(tester, VehicleSectionEditScreen(vehicleId: 'v1', section: section));
    }

    testWidgets('prefills the section and shows client-side errors', (tester) async {
      await pumpEdit(tester, VehicleSection.pricing);

      expect(tester.widget<TextField>(fieldLabelled('Prix par jour')).controller!.text, '35000');
      await tester.enterText(fieldLabelled('Prix par jour'), '100');
      await tapVisible(tester, find.text('Enregistrer'));

      expect(find.textContaining('Le prix journalier doit être compris entre'), findsOneWidget);
      verifyNever(() => harness.repository.updatePricing(any(), any()));
    });

    testWidgets('saves and returns', (tester) async {
      when(() => harness.repository.updatePricing('v1', any()))
          .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(dailyPrice: 40000))));
      await pumpEdit(tester, VehicleSection.pricing);

      await tester.enterText(fieldLabelled('Prix par jour'), '40000');
      await tapVisible(tester, find.text('Enregistrer'));

      verify(() => harness.repository.updatePricing('v1', any(that: containsPair('dailyPrice', 40000)))).called(1);
      expect(find.text('Modifications enregistrées.'), findsOneWidget);
    });

    testWidgets('warns that a new plate sends a published listing back to review', (tester) async {
      await pumpEdit(tester, VehicleSection.identity, status: 'PUBLISHED');

      expect(find.textContaining('renvoie l’annonce en validation'), findsOneWidget);
    });

    testWidgets('fills the handover position from the phone', (tester) async {
      await pumpEdit(tester, VehicleSection.location);

      await tapVisible(tester, find.text('Mettre à jour ma position'));

      expect(find.text('6.365400'), findsOneWidget);
    });

    testWidgets('explains a refused location permission', (tester) async {
      harness.location.error = 'Autorisez l’accès à votre position.';
      await pumpEdit(tester, VehicleSection.location);

      await tapVisible(tester, find.text('Mettre à jour ma position'));

      expect(find.text('Autorisez l’accès à votre position.'), findsOneWidget);
    });

    testWidgets('selects equipment and prices an option', (tester) async {
      when(() => harness.repository.updateFeatures('v1', any())).thenAnswer((_) async => Success(harness.vehicle));
      await pumpEdit(tester, VehicleSection.equipment);

      await tapVisible(tester, find.text('GPS'));
      await tapVisible(tester, find.text('Plein effectué'));
      await tester.enterText(fieldLabelled('Tarif', index: 1), '0');
      await tapVisible(tester, find.text('Enregistrer'));

      final body = verify(() => harness.repository.updateFeatures('v1', captureAny())).captured.single as Map;
      expect(body['equipment'], ['AIR_CONDITIONING', 'GPS']);
      expect(body['options'], anyElement(equals({'code': 'FULL_TANK', 'price': 0, 'unit': 'PER_DAY'})));
    });
  });
}
