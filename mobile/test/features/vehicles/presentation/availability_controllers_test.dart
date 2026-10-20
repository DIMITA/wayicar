import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/vehicles/domain/availability_forms.dart';
import 'package:wayicar/features/vehicles/domain/field_errors.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_calendar.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_records.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';
import 'package:wayicar/features/vehicles/presentation/maintenance_controller.dart';
import 'package:wayicar/features/vehicles/presentation/price_rules_controller.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_calendar_controller.dart';

import '../../../helpers/test_container.dart';
import '../vehicle_fakes.dart';
import '../vehicle_fixtures.dart';

void main() {
  setUpAll(registerVehicleFallbacks);

  late MockVehicleRepository repository;
  late InMemoryVehicleLocalStore store;
  late ProviderContainer container;

  setUp(() {
    repository = MockVehicleRepository();
    store = InMemoryVehicleLocalStore()..catalog = VehicleCatalog.fromJson(catalogJson());
    store.vehicles['$vehicleUserId:v1'] = Vehicle.fromJson(vehicleJson());
    when(() => repository.fetchCatalog()).thenAnswer((_) async => Success(VehicleCatalog.fromJson(catalogJson())));
    when(() => repository.fetch('v1')).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
    when(() => repository.fetchCalendar('v1', any()))
        .thenAnswer((_) async => Success(VehicleCalendar.fromJson(calendarJson(entries: [entryJson()]))));
    container = makeContainer(signedIn: true, overrides: vehicleOverrides(repository: repository, store: store));
  });

  group('calendar', () {
    setUp(() => container.listen(vehicleCalendarProvider('v1'), (_, _) {}));

    VehicleCalendarController controller() => container.read(vehicleCalendarProvider('v1').notifier);
    CalendarState state() => container.read(vehicleCalendarProvider('v1'));

    test('opens on the current month in the vehicle time zone', () async {
      await controller().load();

      expect([state().year, state().month], [2026, 10]);
      expect(state().timezone, 'Africa/Porto-Novo');
      final window = verify(() => repository.fetchCalendar('v1', captureAny())).captured.last as Period;
      expect(window.startAt, DateTime.utc(2026, 9, 30, 23));
      expect(state().calendar.value!.entries, hasLength(1));
    });

    test('moves between months, never before the current one', () async {
      await controller().load();

      expect(controller().canGoBack, isFalse);
      await controller().showMonth(1);
      expect([state().year, state().month], [2026, 11]);
      expect(controller().canGoBack, isTrue);
    });

    test('blocks whole days in the vehicle time zone', () async {
      when(() => repository.createBlock('v1', period: any(named: 'period'), note: any(named: 'note')))
          .thenAnswer((_) async => Success(CalendarEntry.fromJson(entryJson())));
      await controller().load();

      final failure = await controller().block(DateTime(2026, 11, 3), DateTime(2026, 11, 4), note: 'Voyage');

      expect(failure, isNull);
      final period = verify(() => repository.createBlock('v1', period: captureAny(named: 'period'), note: 'Voyage'))
          .captured
          .single as Period;
      expect(period.startAt, DateTime.utc(2026, 11, 2, 23));
      expect(period.endAt, DateTime.utc(2026, 11, 4, 23));
    });

    test('refuses an invalid period without calling the API', () async {
      await controller().load();

      final failure = await controller().block(DateTime(2026, 11, 4), DateTime(2026, 11, 3));

      expect(failure!.message, periodInvalidMessage);
      verifyNever(() => repository.createBlock(any(), period: any(named: 'period'), note: any(named: 'note')));
    });

    test('returns the booking conflict of the API', () async {
      when(() => repository.createBlock('v1', period: any(named: 'period'), note: any(named: 'note'))).thenAnswer(
        (_) async => Failure(apiFailure('CALENDAR_BOOKING_CONFLICT', 'Cette période chevauche une réservation.')),
      );
      await controller().load();

      final failure = await controller().block(DateTime(2026, 11, 3), DateTime(2026, 11, 4));

      expect(failure!.message, 'Cette période chevauche une réservation.');
    });

    test('lifts a block', () async {
      when(() => repository.deleteBlock('v1', 'b1')).thenAnswer((_) async => const Success(null));
      await controller().load();

      expect(await controller().unblock('b1'), isNull);
      verify(() => repository.deleteBlock('v1', 'b1')).called(1);
    });
  });

  group('price rules', () {
    setUp(() {
      when(() => repository.fetchPriceRules('v1')).thenAnswer((_) async => Success([PriceRule.fromJson(priceRuleJson())]));
      container.listen(priceRulesProvider('v1'), (_, _) {});
      container.listen(quoteSimulationProvider('v1'), (_, _) {});
    });

    PriceRulesController controller() => container.read(priceRulesProvider('v1').notifier);

    test('lists the rules', () async {
      expect(await container.read(priceRulesProvider('v1').future), hasLength(1));
    });

    test('validates before creating', () async {
      await container.read(priceRulesProvider('v1').future);

      final failure = await controller().create(PriceRuleDraft(
        kind: PriceRuleKind.promotion,
        startDate: DateTime(2026, 12, 1),
        endDate: DateTime(2026, 12, 2),
      ));

      expect(failure, isA<FieldErrors>());
      verifyNever(() => repository.createPriceRule(any(), any()));
    });

    test('creates then reloads; deletes', () async {
      when(() => repository.createPriceRule('v1', any())).thenAnswer((_) async => Success(PriceRule.fromJson(priceRuleJson())));
      when(() => repository.deletePriceRule('v1', 'r1')).thenAnswer((_) async => const Success(null));
      await container.read(priceRulesProvider('v1').future);

      expect(
        await controller().create(PriceRuleDraft(
          kind: PriceRuleKind.seasonal,
          startDate: DateTime(2026, 12, 20),
          endDate: DateTime(2027, 1, 5),
          dailyPrice: '45000',
        )),
        isNull,
      );
      expect(await controller().delete('r1'), isNull);
      verify(() => repository.fetchPriceRules('v1')).called(3);
    });

    test('simulates a quote from the pick-up to the return date', () async {
      when(() => repository.quote('v1', period: any(named: 'period'), options: any(named: 'options')))
          .thenAnswer((_) async => Success(VehicleQuote.fromJson(quoteJson())));

      final failure = await container
          .read(quoteSimulationProvider('v1').notifier)
          .simulate(DateTime(2026, 11, 2), DateTime(2026, 11, 9), options: ['CHILD_SEAT']);

      expect(failure, isNull);
      expect(container.read(quoteSimulationProvider('v1'))!.value!.totalAmount, 243050);
      final period = verify(() => repository.quote('v1', period: captureAny(named: 'period'), options: ['CHILD_SEAT']))
          .captured
          .single as Period;
      expect(period.endAt!.difference(period.startAt).inDays, 7);
    });
  });

  group('maintenance', () {
    setUp(() {
      when(() => repository.fetchMaintenances('v1'))
          .thenAnswer((_) async => Success([Maintenance.fromJson(maintenanceJson())]));
      container.listen(maintenancesProvider('v1'), (_, _) {});
    });

    MaintenanceController controller() => container.read(maintenancesProvider('v1').notifier);

    test('declares an incident and reports the impacted bookings', () async {
      when(() => repository.declareMaintenance('v1', any())).thenAnswer(
        (_) async => Success(MaintenanceChange.fromJson({...maintenanceJson(type: 'BREAKDOWN'), 'impactedBookingIds': ['bk1', 'bk2']})),
      );
      await container.read(maintenancesProvider('v1').future);

      final outcome = await controller().declare(
        type: MaintenanceType.breakdown,
        startAt: vehicleNow,
        endAt: null,
        description: 'Moteur',
      );

      expect(outcome.failure, isNull);
      expect(outcome.impactedBookings, 2);
      verify(() => repository.declareMaintenance('v1', any(that: containsPair('type', 'BREAKDOWN')))).called(1);
    });

    test('refuses an end before the start', () async {
      await container.read(maintenancesProvider('v1').future);

      final outcome = await controller().declare(
        type: MaintenanceType.preventive,
        startAt: vehicleNow,
        endAt: vehicleNow.subtract(const Duration(days: 1)),
        description: '',
      );

      expect(outcome.failure!.message, periodInvalidMessage);
    });

    test('extends, resolves and closes', () async {
      when(() => repository.extendMaintenance('v1', 'm1', any())).thenAnswer(
        (_) async => Success(MaintenanceChange.fromJson({...maintenanceJson(), 'impactedBookingIds': <String>[]})),
      );
      when(() => repository.resolveMaintenance('v1', 'm1', 'Vidange faite'))
          .thenAnswer((_) async => Success(Maintenance.fromJson(maintenanceJson(status: 'RESOLVED'))));
      when(() => repository.closeMaintenance('v1', 'm1'))
          .thenAnswer((_) async => Success(Maintenance.fromJson(maintenanceJson(status: 'CLOSED'))));
      await container.read(maintenancesProvider('v1').future);

      expect((await controller().extend('m1', DateTime.utc(2026, 11, 20))).failure, isNull);
      expect(await controller().resolve('m1', '  '), isA<FieldErrors>());
      expect(await controller().resolve('m1', 'Vidange faite'), isNull);
      expect(await controller().close('m1'), isNull);
    });
  });
}
