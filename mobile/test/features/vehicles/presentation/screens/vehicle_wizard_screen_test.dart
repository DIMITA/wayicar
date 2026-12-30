import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_drafts.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_form.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_wizard_screen.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_wizard_controller.dart';

import '../../../../helpers/pump_app.dart';
import '../../vehicle_fakes.dart';
import '../../vehicle_fixtures.dart';
import '../../vehicle_screen_harness.dart';

void main() {
  setUpAll(registerVehicleFallbacks);

  late VehicleHarness harness;

  setUp(() {
    harness = VehicleHarness();
    when(() => harness.repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer((_) async => Success(harness.vehicle));
    when(() => harness.repository.update(any(), any())).thenAnswer((_) async => Success(harness.vehicle));
    when(() => harness.repository.updatePricing(any(), any())).thenAnswer((_) async => Success(harness.vehicle));
  });

  Future<void> pump(WidgetTester tester) =>
      harness.pump(tester, const VehicleWizardScreen(), stubs: [AppRoutes.vehicle('v1')]);

  Future<void> enter(WidgetTester tester, String label, String text) async {
    final field = fieldLabelled(label);
    await tester.ensureVisible(field);
    await tester.enterText(field, text);
    await tester.pump();
  }

  testWidgets('starts on step 1 of 8 with the identity form', (tester) async {
    await pump(tester);

    expect(find.textContaining('Étape 1 sur 8'), findsOneWidget);
    expect(find.text('Identité du véhicule'), findsOneWidget);
    expect(find.text('Immatriculation'), findsOneWidget);
    expect(find.text('Retour à l’étape précédente'), findsNothing);
  });

  testWidgets('shows the field errors instead of continuing', (tester) async {
    await pump(tester);

    await tapVisible(tester, find.text('Continuer'));

    expect(find.text('Indiquez la marque du véhicule.'), findsOneWidget);
    expect(find.textContaining('Étape 1 sur 8'), findsOneWidget);
    verifyNever(() => harness.repository.create(any(), idempotencyKey: any(named: 'idempotencyKey')));
  });

  testWidgets('creates the listing and moves to the characteristics', (tester) async {
    await pump(tester);

    await enter(tester, 'Marque', 'Toyota');
    await enter(tester, 'Modèle', 'Corolla');
    await enter(tester, 'Année', '2019');
    await enter(tester, 'Immatriculation', 'AB 1234 RB');
    await tapVisible(tester, find.text('Continuer'));

    verify(() => harness.repository.create(any(that: containsPair('plateNumber', 'AB 1234 RB')), idempotencyKey: any(named: 'idempotencyKey'))).called(1);
    expect(find.textContaining('Étape 2 sur 8'), findsOneWidget);
    expect(find.text('Boîte de vitesses'), findsOneWidget);
    expect(harness.store.wizards[vehicleUserId]!.vehicleId, 'v1');
  });

  testWidgets('offline, keeps going and says the work is saved on the phone', (tester) async {
    when(() => harness.repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer((_) async => const Failure(offlineFailure));
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(
      form: VehicleForm(values: {'brand': 'Toyota', 'model': 'Corolla', 'year': '2019', 'plateNumber': 'AB12'}),
      unsynced: {},
    );
    await pump(tester);

    await tapVisible(tester, find.text('Continuer'));

    expect(find.textContaining('Étape 2 sur 8'), findsOneWidget);
    expect(find.text(VehicleWizardController.savedOffline), findsOneWidget);
  });

  testWidgets('the pricing step previews the renter price live', (tester) async {
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.pricing);
    await pump(tester);

    await enter(tester, 'Prix par jour', '35000');
    await enter(tester, 'Réduction semaine', '10');

    expect(find.text('Ce que paiera le locataire'), findsOneWidget);
    expect(find.text(formatFcfa(35000)), findsOneWidget);
    expect(find.text(formatFcfa(220500)), findsOneWidget);
  });

  testWidgets('photos wait for the listing to exist on the server', (tester) async {
    when(() => harness.repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer((_) async => const Failure(offlineFailure));
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(
      step: WizardStep.photos,
      form: VehicleForm(values: {'brand': 'Toyota', 'model': 'Corolla', 'year': '2019', 'plateNumber': 'AB12'}),
    );
    await pump(tester);

    expect(find.text('Fiche pas encore envoyée'), findsOneWidget);
    when(() => harness.repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer((_) async => Success(harness.vehicle));
    await tapVisible(tester, find.text('Envoyer maintenant'));

    expect(find.text('Ajoutez des photos'), findsOneWidget);
    expect(find.text('Arrière'), findsOneWidget);
  });

  testWidgets('the photo step says how many are missing and waits for them', (tester) async {
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.photos);
    await pump(tester);

    expect(find.textContaining('5 photos minimum'), findsOneWidget);
    expect(find.text('Encore 4 photos pour continuer'), findsOneWidget);
    expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Continuer')).onPressed, isNull);
  });

  testWidgets('goes back to the previous step', (tester) async {
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.photos);
    await pump(tester);

    await tapVisible(tester, find.text('Retour à l’étape précédente'));

    expect(find.textContaining('Étape 5 sur 8'), findsOneWidget);
  });

  testWidgets('the review lists what is left and blocks an incomplete submission', (tester) async {
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.review);
    await pump(tester);

    expect(find.text('Ce qu’il reste à faire'), findsOneWidget);
    expect(find.text('Prix journalier'), findsOneWidget);
    final submit = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Soumettre à validation'));
    expect(submit.onPressed, isNull);

    await tapVisible(tester, find.text('Prix journalier'));
    expect(find.textContaining('Étape 5 sur 8'), findsOneWidget);
  });

  testWidgets('submits a complete listing and opens it', (tester) async {
    harness.showVehicle(Vehicle.fromJson(vehicleJson(readiness: readyReadiness())));
    when(() => harness.repository.submit('v1'))
        .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(status: 'PENDING_REVIEW'))));
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.review);
    await pump(tester);

    expect(find.text('Votre annonce est complète : soumettez-la à validation.'), findsOneWidget);
    await tapVisible(tester, find.text('Soumettre à validation'));

    verify(() => harness.repository.submit('v1')).called(1);
    expect(find.text(stubFor(AppRoutes.vehicle('v1'))), findsOneWidget);
    expect(harness.store.wizards[vehicleUserId]!.isEmpty, isTrue);
  });
}
