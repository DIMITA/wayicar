import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_drafts.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_form.dart';
import 'package:wayicar/features/vehicles/presentation/screens/my_vehicles_screen.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/pump_app.dart';
import '../../vehicle_fakes.dart';
import '../../vehicle_fixtures.dart';
import '../../vehicle_screen_harness.dart';

void main() {
  setUpAll(registerVehicleFallbacks);

  late VehicleHarness harness;

  setUp(() => harness = VehicleHarness());

  Future<void> pump(WidgetTester tester) => harness.pump(
        tester,
        const MyVehiclesScreen(),
        stubs: [AppRoutes.vehicleNew, AppRoutes.vehicle('v1'), AppRoutes.vehicle('v2'), AppRoutes.kyc],
      );

  testWidgets('shows every vehicle with its status and price', (tester) async {
    when(() => harness.repository.fetchMine()).thenAnswer((_) async => Success([
          VehicleSummary.fromJson(summaryJson(status: 'PUBLISHED')),
          VehicleSummary.fromJson(summaryJson(id: 'v2', status: 'CHANGES_REQUESTED', brand: 'Kia', model: 'Picanto', dailyPrice: null)),
        ]));
    await pump(tester);

    expect(find.text('Toyota Corolla · 2019'), findsOneWidget);
    expect(find.text(VehicleStatus.published.label), findsOneWidget);
    expect(find.text(VehicleStatus.changesRequested.label), findsOneWidget);
    expect(find.textContaining('35'), findsWidgets);
    expect(find.text('Prix à définir'), findsOneWidget);

    await tapVisible(tester, find.text('Kia Picanto · 2019'));
    expect(find.text(stubFor(AppRoutes.vehicle('v2'))), findsOneWidget);
  });

  testWidgets('every status of the contract has a badge label', (tester) async {
    when(() => harness.repository.fetchMine()).thenAnswer((_) async => Success([
          for (final status in VehicleStatus.values.where((s) => s != VehicleStatus.deleted))
            VehicleSummary.fromJson(summaryJson(id: status.apiName, status: status.apiName)),
        ]));
    await pump(tester);

    for (final status in VehicleStatus.values.where((s) => s != VehicleStatus.deleted)) {
      await tester.scrollUntilVisible(find.text(status.label), 200, scrollable: find.byType(Scrollable).first);
      expect(find.text(status.label), findsOneWidget);
    }
  });

  testWidgets('invites a new owner to add a first vehicle', (tester) async {
    when(() => harness.repository.fetchMine()).thenAnswer((_) async => const Success([]));
    await pump(tester);

    expect(find.text('Rentabilisez votre véhicule'), findsOneWidget);
    await tapVisible(tester, find.text('Ajouter un véhicule'));
    expect(find.text(stubFor(AppRoutes.vehicleNew)), findsOneWidget);
  });

  testWidgets('an owner without verified identity is sent to the KYC', (tester) async {
    harness.useOwner(sampleUser(roles: const ['OWNER'], kycStatus: 'NOT_STARTED'));
    await pump(tester);

    expect(find.text('Identité à vérifier'), findsOneWidget);
    await tapVisible(tester, find.text('Ajouter un véhicule'));
    expect(find.text(MyVehiclesScreen.kycMessage), findsOneWidget);

    await tapVisible(tester, find.text('Vérifier mon identité').last);
    expect(find.text(stubFor(AppRoutes.kyc)), findsOneWidget);
  });

  testWidgets('offers to resume the listing in progress', (tester) async {
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(
      step: WizardStep.pricing,
      form: VehicleForm(values: {'brand': 'Kia', 'model': 'Rio'}),
    );
    await pump(tester);

    expect(find.text('Kia Rio · étape « Tarifs »'), findsOneWidget);
    await tapVisible(tester, find.text('Reprendre l’annonce'));
    expect(find.text(stubFor(AppRoutes.vehicleNew)), findsOneWidget);
  });

  testWidgets('starting over asks before forgetting the local draft', (tester) async {
    harness.store.wizards[vehicleUserId] = const VehicleWizardDraft(form: VehicleForm(values: {'brand': 'Kia'}));
    await pump(tester);

    await tapVisible(tester, find.text('Ajouter un véhicule'));
    expect(find.text('Recommencer une annonce ?'), findsOneWidget);
    await tapVisible(tester, find.text('Recommencer'));

    expect(harness.store.wizards[vehicleUserId]!.isEmpty, isTrue);
    expect(find.text(stubFor(AppRoutes.vehicleNew)), findsOneWidget);
  });

  testWidgets('keeps the offline list and shows the error of a first load', (tester) async {
    when(() => harness.repository.fetchMine()).thenAnswer((_) async => const Failure(offlineFailure));
    await pump(tester);

    expect(find.text(offlineFailure.message), findsOneWidget);
    expect(find.text('Réessayer'), findsOneWidget);
  });
}
