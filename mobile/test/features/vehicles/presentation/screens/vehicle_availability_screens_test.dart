import 'package:flutter/cupertino.dart' show CupertinoSwitch;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_calendar.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_records.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_calendar_screen.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_history_screen.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_maintenance_screen.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_price_rules_screen.dart';
import 'package:wayicar/features/vehicles/presentation/widgets/price_rule_sheet.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';

import '../../vehicle_fakes.dart';
import '../../vehicle_fixtures.dart';
import '../../vehicle_screen_harness.dart';

void main() {
  setUpAll(registerVehicleFallbacks);

  late VehicleHarness harness;

  setUp(() {
    harness = VehicleHarness();
    harness.showVehicle(Vehicle.fromJson(vehicleJson(status: 'PUBLISHED')));
  });

  group('calendar', () {
    setUp(() {
      when(() => harness.repository.fetchCalendar('v1', any())).thenAnswer((_) async => Success(VehicleCalendar.fromJson(
            calendarJson(entries: [
              entryJson(startAt: '2026-10-24T23:00:00.000Z', endAt: '2026-10-26T23:00:00.000Z', note: 'Voyage'),
              entryJson(id: 'r1', type: 'RESERVED', startAt: '2026-10-28T08:00:00.000Z', endAt: '2026-10-29T08:00:00.000Z'),
            ]),
          )));
    });

    Future<void> pump(WidgetTester tester) => harness.pump(tester, const VehicleCalendarScreen(vehicleId: 'v1'));

    testWidgets('shows the current month, the legend and the month entries', (tester) async {
      await pump(tester);

      expect(find.text('Octobre 2026'), findsOneWidget);
      for (final legend in ['Réservé', 'Demande en attente', 'Bloqué par vous', 'Disponible']) {
        expect(find.text(legend), findsWidgets);
      }
      expect(find.bySemanticsLabel(RegExp('25 oct. 2026, Bloqué')), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp('28 oct. 2026, Réservé')), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp('21 oct. 2026, disponible')), findsOneWidget);
      await tester.scrollUntilVisible(find.text('Du 25 oct. 2026 au 26 oct. 2026'), 200, scrollable: find.byType(Scrollable).first);
      expect(find.text('Voyage'), findsOneWidget);
    });

    testWidgets('opened before the vehicle is known, shows its days once it is', (tester) async {
      harness.store.vehicles.clear();
      await pump(tester);

      expect(find.bySemanticsLabel(RegExp('24 oct. 2026, disponible')), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp('25 oct. 2026, Bloqué')), findsOneWidget);
    });

    testWidgets('a free day can get a special price', (tester) async {
      await pump(tester);

      await tapVisible(tester, find.bySemanticsLabel(RegExp('21 oct. 2026, disponible')));
      await tapVisible(tester, find.text('Fixer un prix spécial'));

      expect(find.byType(PriceRuleSheet), findsOneWidget);
      expect(find.text('21/10/2026'), findsNWidgets(2));
    });

    testWidgets('saves the price and the instant booking', (tester) async {
      when(() => harness.repository.updatePricing('v1', any())).thenAnswer((_) async => Success(harness.vehicle));
      when(() => harness.repository.update('v1', any())).thenAnswer((_) async => Success(harness.vehicle));
      await pump(tester);

      final price = fieldLabelled('Prix par jour');
      await tester.ensureVisible(price);
      await tester.enterText(price, '42000');
      await tapVisible(tester, find.byType(CupertinoSwitch).first);
      await tapVisible(tester, find.text('Enregistrer'));

      verify(() => harness.repository.updatePricing('v1', any(that: containsPair('dailyPrice', 42000)))).called(1);
      verify(() => harness.repository.update('v1', {'instantBooking': true})).called(1);
      expect(find.text('Calendrier et prix enregistrés.'), findsOneWidget);
    });

    testWidgets('driving the renter is announced as coming', (tester) async {
      await pump(tester);

      await tapVisible(tester, find.byType(CupertinoSwitch).last);

      expect(find.textContaining('bientôt'), findsOneWidget);
    });

    testWidgets('cannot go before the current month', (tester) async {
      await pump(tester);

      final previous = tester.widget<IconButton>(find.ancestor(of: find.byTooltip('Mois précédent'), matching: find.byType(IconButton)).first);
      expect(previous.onPressed, isNull);

      await tapVisible(tester, find.byTooltip('Mois suivant'));
      expect(find.text('Novembre 2026'), findsOneWidget);
    });

    testWidgets('blocks a free day tapped on the grid', (tester) async {
      when(() => harness.repository.createBlock('v1', period: any(named: 'period'), note: any(named: 'note')))
          .thenAnswer((_) async => Success(CalendarEntry.fromJson(entryJson())));
      await pump(tester);

      await tapVisible(tester, find.bySemanticsLabel(RegExp('21 oct. 2026, disponible')));
      expect(find.text('Bloquer des dates').last, findsOneWidget);
      await tapVisible(tester, find.text('Bloquer ces dates'));

      final period = verify(() => harness.repository.createBlock('v1', period: captureAny(named: 'period'), note: null))
          .captured
          .single as Period;
      expect(period.startAt, DateTime.utc(2026, 10, 20, 23));
      expect(period.endAt, DateTime.utc(2026, 10, 21, 23));
      expect(find.text('Dates bloquées.'), findsOneWidget);
    });

    testWidgets('shows a booking conflict', (tester) async {
      when(() => harness.repository.createBlock('v1', period: any(named: 'period'), note: any(named: 'note'))).thenAnswer(
        (_) async => Failure(apiFailure('CALENDAR_BOOKING_CONFLICT', 'Cette période chevauche une réservation.')),
      );
      await pump(tester);

      await tapVisible(tester, find.bySemanticsLabel(RegExp('21 oct. 2026, disponible')));
      await tapVisible(tester, find.text('Bloquer ces dates'));

      expect(find.text('Cette période chevauche une réservation.'), findsOneWidget);
    });

    testWidgets('lifts a block after confirmation', (tester) async {
      when(() => harness.repository.deleteBlock('v1', 'b1')).thenAnswer((_) async => const Success(null));
      await pump(tester);

      await tapVisible(tester, find.text('Lever le blocage'));
      await tapVisible(tester, find.widgetWithText(FilledButton, 'Lever le blocage'));

      verify(() => harness.repository.deleteBlock('v1', 'b1')).called(1);
    });
  });

  group('price rules', () {
    setUp(() {
      when(() => harness.repository.fetchPriceRules('v1')).thenAnswer((_) async => Success([
            PriceRule.fromJson(priceRuleJson(status: 'ACTIVE')),
            PriceRule.fromJson(priceRuleJson(id: 'r2', kind: 'PROMOTION', dailyPrice: null, discountPercent: 15)),
          ]));
    });

    Future<void> pump(WidgetTester tester) => harness.pump(tester, const VehiclePriceRulesScreen(vehicleId: 'v1'));

    testWidgets('lists the rules with their status', (tester) async {
      await pump(tester);

      expect(find.text('Fêtes de fin d’année'), findsOneWidget);
      expect(find.text('Tarif saisonnier · ${formatFcfa(45000)} / jour'), findsOneWidget);
      expect(find.text('Promotion · −15 %'), findsOneWidget);
      expect(find.text(PriceRuleStatus.active.label), findsOneWidget);
    });

    testWidgets('validates a new rule in the sheet', (tester) async {
      await pump(tester);

      await tapVisible(tester, find.text('Ajouter une règle'));
      await tapVisible(tester, find.text('Enregistrer la règle'));

      expect(find.text('Choisissez la date de début.'), findsOneWidget);
      verifyNever(() => harness.repository.createPriceRule(any(), any()));
    });

    testWidgets('deletes a rule after confirmation', (tester) async {
      when(() => harness.repository.deletePriceRule('v1', 'r1')).thenAnswer((_) async => const Success(null));
      await pump(tester);

      await tapVisible(tester, find.text('Supprimer').first);
      await tapVisible(tester, find.widgetWithText(DangerButton, 'Supprimer'));

      verify(() => harness.repository.deletePriceRule('v1', 'r1')).called(1);
    });
  });

  group('maintenance', () {
    Future<void> pump(WidgetTester tester, List<Map<String, dynamic>> items) {
      when(() => harness.repository.fetchMaintenances('v1'))
          .thenAnswer((_) async => Success([for (final item in items) Maintenance.fromJson(item)]));
      when(() => harness.repository.fetchCalendar('v1', any())).thenAnswer((_) async => Success(VehicleCalendar.fromJson(calendarJson())));
      return harness.pump(tester, const VehicleMaintenanceScreen(vehicleId: 'v1'));
    }

    testWidgets('a resolved incident can be closed by the owner', (tester) async {
      when(() => harness.repository.closeMaintenance('v1', 'm1'))
          .thenAnswer((_) async => Success(Maintenance.fromJson(maintenanceJson(status: 'CLOSED'))));
      await pump(tester, [maintenanceJson(status: 'RESOLVED', resolution: 'Vidange faite')]);

      expect(find.text('Résolution : Vidange faite'), findsOneWidget);
      await tapVisible(tester, find.text('Clôturer'));
      await tapVisible(tester, find.widgetWithText(FilledButton, 'Clôturer'));

      verify(() => harness.repository.closeMaintenance('v1', 'm1')).called(1);
    });

    testWidgets('a critical incident is closed by Wayicar only', (tester) async {
      await pump(tester, [maintenanceJson(type: 'ACCIDENT', status: 'RESOLVED', critical: true)]);

      expect(find.text('Accident ou sinistre'), findsOneWidget);
      expect(find.text('Clôture par l’équipe Wayicar après vérification.'), findsOneWidget);
      expect(find.text('Clôturer'), findsNothing);
    });

    testWidgets('records a resolution', (tester) async {
      when(() => harness.repository.resolveMaintenance('v1', 'm1', 'Pièce changée'))
          .thenAnswer((_) async => Success(Maintenance.fromJson(maintenanceJson(status: 'RESOLVED'))));
      await pump(tester, [maintenanceJson(status: 'IN_PROGRESS')]);

      await tapVisible(tester, find.text('Indiquer la résolution'));
      await tester.enterText(find.byType(TextField).last, 'Pièce changée');
      await tapVisible(tester, find.text('Enregistrer'));

      verify(() => harness.repository.resolveMaintenance('v1', 'm1', 'Pièce changée')).called(1);
    });

    testWidgets('notes the costs, null when left empty (MFC-12I)', (tester) async {
      when(() => harness.repository.saveMaintenanceCosts('v1', 'm1', cost: 45000, provider: 'Garage Étoile', mileageKm: null))
          .thenAnswer((_) async => const Success(null));
      await pump(tester, [maintenanceJson()]);

      await tapVisible(tester, find.text('Noter les coûts'));
      await tester.enterText(find.byType(TextField).at(0), '45000');
      await tester.enterText(find.byType(TextField).at(1), ' Garage Étoile ');
      await tapVisible(tester, find.text('Enregistrer les coûts'));

      expect(find.text('Coûts enregistrés.'), findsOneWidget);
    });

    testWidgets('shows the costs and sends a new invoice', (tester) async {
      when(() => harness.repository.uploadMaintenanceInvoice('v1', 'm1', any())).thenAnswer((_) async => const Success(null));
      await pump(tester, [
        {...maintenanceJson(status: 'CLOSED'), 'cost': 45000, 'provider': 'Garage Étoile', 'mileageKm': 82000, 'hasInvoice': true},
      ]);

      expect(find.text(formatFcfa(45000)), findsOneWidget);
      expect(find.text('Garage Étoile'), findsOneWidget);
      expect(find.text('Télécharger la facture'), findsOneWidget);
      await tapVisible(tester, find.text('Remplacer la facture'));
      await tapVisible(tester, find.text('Prendre une photo'));

      verify(() => harness.repository.uploadMaintenanceInvoice('v1', 'm1', any())).called(1);
      expect(harness.capture.deleted, hasLength(1));
      expect(find.text('Facture enregistrée.'), findsOneWidget);
    });

    testWidgets('the declaration excludes the administrative immobilisation', (tester) async {
      await pump(tester, const []);

      expect(find.text('Aucune intervention déclarée.'), findsOneWidget);
      await tapVisible(tester, find.text('Déclarer une intervention'));
      await tapVisible(tester, find.text('Choisissez'));

      expect(find.text(MaintenanceType.breakdown.label), findsWidgets);
      expect(find.text(MaintenanceType.administrativeImmobilisation.label), findsNothing);
    });
  });

  testWidgets('history tells what changed and who did it', (tester) async {
    when(() => harness.repository.fetchHistory('v1', ownerId: vehicleUserId)).thenAnswer((_) async => Success([
          VehicleHistoryEntry.fromJson(
            {...historyJson(action: 'REQUEST_CHANGES', fromStatus: 'PENDING_REVIEW', toStatus: 'CHANGES_REQUESTED', comment: 'Photos floues.'), 'actorId': 'admin'},
            ownerId: vehicleUserId,
          ),
          VehicleHistoryEntry.fromJson(
            historyJson(details: {'changes': {'dailyPrice': {'from': 30000, 'to': 35000}}}),
            ownerId: vehicleUserId,
          ),
        ]));
    await harness.pump(tester, const VehicleHistoryScreen(vehicleId: 'v1'));

    expect(find.text('Corrections demandées'), findsOneWidget);
    expect(find.text('En validation → Corrections demandées'), findsOneWidget);
    expect(find.text('« Photos floues. »'), findsOneWidget);
    expect(find.textContaining('Par Wayicar'), findsOneWidget);
    expect(find.text('Champs : Prix journalier'), findsOneWidget);
    expect(find.textContaining('Par vous'), findsOneWidget);
  });
}
