import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/vehicles/data/api_vehicle_tools_repository.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_tools.dart';
import 'package:wayicar/features/vehicles/presentation/screens/calendar_link_screen.dart';
import 'package:wayicar/features/vehicles/presentation/screens/service_plans_screen.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_tracker_screen.dart';
import 'package:wayicar/features/vehicles/presentation/widgets/duplicate_vehicle_sheet.dart';
import 'package:wayicar/shared/data/json_api.dart';

import '../../../../helpers/fake_http_adapter.dart';
import '../../../../helpers/pump_app.dart';

class _MockTools extends Mock implements VehicleToolsRepository {}

Json planJson({String state = 'SOON'}) =>
    {'id': 'p1', 'label': 'Vidange', 'state': state, 'dueOn': '2027-03-01', 'dueKm': 90000};

void main() {
  late _MockTools tools;

  setUpAll(() => registerFallbackValue(DateTime(2026)));
  setUp(() => tools = _MockTools());

  Future<void> pump(WidgetTester tester, Widget screen, {List<String> stubs = const []}) => pumpScreen(
        tester,
        screen,
        signedIn: true,
        stubs: stubs,
        overrides: [vehicleToolsRepositoryProvider.overrideWithValue(tools)],
      );

  test('calls the routes of the vehicle', () async {
    final adapter = FakeHttpAdapter()
      ..enqueueJson(200, [planJson()])
      ..enqueueJson(201, planJson())
      ..enqueueJson(201, {'id': 'v9'})
      ..enqueueJson(200, {'url': null})
      ..enqueueJson(200, {'status': 'ACTIVE', 'accesses': <Json>[]})
      ..enqueueJson(201, <String, dynamic>{});
    final api = ApiVehicleToolsRepository(dio: fakeDio(adapter));
    final plan = unwrap(await api.servicePlans('v1')).single;
    expect(plan.state, ServiceState.soon);
    expect(plan.dueLabel, contains(' ou à 90'));
    await api.addServicePlan('v1', label: 'Vidange', lastDoneOn: DateTime(2026, 12, 1), everyKm: 10000);
    expect(adapter.requests.last.data, {'label': 'Vidange', 'lastDoneOn': '2026-12-01', 'everyKm': 10000});
    expect(unwrap(await api.duplicate('v1', 'AB 1')), 'v9');
    expect(unwrap(await api.calendarLink('v1')), isNull);
    expect(unwrap(await api.tracker('v1')).isActive, isTrue);
    await api.requestTracker('v1');
    expect(adapter.requests.last.data, {'acceptTrackerTerms': true});
  });

  testWidgets('a service is marked as done', (tester) async {
    when(() => tools.servicePlans('v1')).thenAnswer((_) async => Success([ServicePlan.fromJson(planJson())]));
    when(() => tools.serviceDone('v1', 'p1', doneOn: any(named: 'doneOn'), mileageKm: 85000))
        .thenAnswer((_) async => const Success(null));
    await pump(tester, const ServicePlansScreen(vehicleId: 'v1'));
    expect(find.text('Bientôt'), findsOneWidget);
    await tester.tap(find.text('Entretien fait'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), '85000');
    await tester.tap(find.text('Enregistrer'));
    await tester.pumpAndSettle();
    verify(() => tools.serviceDone('v1', 'p1', doneOn: any(named: 'doneOn'), mileageKm: 85000)).called(1);
  });

  testWidgets('a new service needs an interval', (tester) async {
    when(() => tools.servicePlans('v1')).thenAnswer((_) async => const Success([]));
    await pump(tester, const ServicePlansScreen(vehicleId: 'v1'));
    await tester.tap(find.text('Planifier un entretien'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'Vidange');
    await tester.ensureVisible(find.text('Planifier'));
    await tester.tap(find.text('Planifier'));
    await tester.pumpAndSettle();
    expect(find.text('Indiquez un intervalle en mois ou en kilomètres.'), findsOneWidget);
  });

  testWidgets('the calendar link is created, then copied', (tester) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') copied = (call.arguments as Map)['text'] as String;
      return null;
    });
    String? link;
    when(() => tools.calendarLink('v1')).thenAnswer((_) async => Success(link));
    when(() => tools.createCalendarLink('v1')).thenAnswer((_) async => Success(link = 'https://x/c.ics'));
    await pump(tester, const CalendarLinkScreen(vehicleId: 'v1'));
    await tester.tap(find.text('Créer le lien'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Copier le lien'));
    await tester.pumpAndSettle();
    expect(copied, 'https://x/c.ics');
  });

  testWidgets('a tracker is asked for only once the terms are accepted', (tester) async {
    when(() => tools.tracker('v1')).thenAnswer((_) async => const Success(VehicleTracker(status: null, accesses: [])));
    when(() => tools.requestTracker('v1')).thenAnswer((_) async => const Success(null));
    await pump(tester, const VehicleTrackerScreen(vehicleId: 'v1'));
    await tester.tap(find.text('Demander un traceur'));
    await tester.pumpAndSettle();
    verifyNever(() => tools.requestTracker(any()));
    await tester.tap(find.byType(CheckboxListTile));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Demander un traceur'));
    await tester.pumpAndSettle();
    verify(() => tools.requestTracker('v1')).called(1);
  });

  testWidgets('each reading of the position is listed', (tester) async {
    when(() => tools.tracker('v1')).thenAnswer((_) async => Success(VehicleTracker(status: 'ACTIVE', accesses: [
          TrackerAccess(occurredAt: DateTime(2026, 12, 1, 9), purpose: 'LATE_RETURN', byStaff: false),
        ])));
    await pump(tester, const VehicleTrackerScreen(vehicleId: 'v1'));
    expect(find.textContaining('Retour en retard'), findsOneWidget);
  });

  testWidgets('a copy opens as a draft; a refusal stays in the form', (tester) async {
    when(() => tools.duplicate('v1', 'BAD')).thenAnswer(
        (_) async => const Failure(AppFailure(code: 'X', message: 'Cette immatriculation est déjà utilisée.')));
    when(() => tools.duplicate('v1', 'AB 2')).thenAnswer((_) async => const Success('v2'));
    await pump(
      tester,
      Builder(
        builder: (context) => Scaffold(
          body: TextButton(onPressed: () => duplicateVehicle(context, 'v1'), child: const Text('go')),
        ),
      ),
      stubs: [AppRoutes.vehiclePattern],
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'BAD');
    await tester.tap(find.text('Créer la copie'));
    await tester.pumpAndSettle();
    expect(find.text('Cette immatriculation est déjà utilisée.'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'AB 2');
    await tester.tap(find.text('Créer la copie'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.vehiclePattern)), findsOneWidget);
  });
}
