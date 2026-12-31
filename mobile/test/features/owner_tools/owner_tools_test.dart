import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/owner_tools/data/api_owner_tools_repository.dart';
import 'package:wayicar/features/owner_tools/domain/owner_tools.dart';
import 'package:wayicar/features/owner_tools/domain/owner_tools_repository.dart';
import 'package:wayicar/features/owner_tools/presentation/fleet_calendar_screen.dart';
import 'package:wayicar/features/owner_tools/presentation/fleet_managers_screen.dart';
import 'package:wayicar/features/owner_tools/presentation/fleet_memberships_screen.dart';
import 'package:wayicar/features/owner_tools/presentation/owner_advice_screen.dart';
import 'package:wayicar/features/owner_tools/presentation/owner_reports_screen.dart';
import 'package:wayicar/features/owner_tools/presentation/owner_statistics_screen.dart';
import 'package:wayicar/features/owner_tools/presentation/promo_codes_screen.dart';
import 'package:wayicar/shared/data/file_download.dart';
import 'package:wayicar/shared/data/json_api.dart';
import 'package:wayicar/shared/state/acting_for.dart';

import '../../helpers/fake_http_adapter.dart';
import '../../helpers/pump_app.dart';

class _MockRepository extends Mock implements OwnerToolsRepository {}

Json statisticsJson({int net = 52500}) => {
      'period': {'from': '2026-11-30', 'to': '2026-12-29'},
      'revenue': {
        'gross': 70000,
        'commission': 17500,
        'fees': 0,
        'net': net,
        'previousNet': 0,
        'evolutionPercent': 12,
        'series': {
          'unit': 'DAY',
          'points': [
            {'key': '2026-11-30', 'net': 0},
            {'key': '2026-12-01', 'net': net},
          ],
        },
      },
      'bookings': {'requested': 3, 'rentals': 1},
      'occupancy': {'percent': 9},
      'acceptance': {'percent': 100},
      'cancellations': {'ownerPercent': 0},
      'responseMinutes': 25,
      'vehicles': [
        {'vehicleId': 'v1', 'label': 'Toyota Corolla', 'net': net, 'rentals': 1, 'occupancyPercent': 18},
      ],
    };

Json promoJson({String? disabledAt}) => {
      'id': 'p1',
      'code': 'ETE10',
      'discountPercent': 10,
      'startDate': '2026-12-30',
      'endDate': '2027-01-29',
      'maxUses': 20,
      'vehicleId': null,
      'disabledAt': disabledAt,
      'uses': 3,
    };

const forecast = OwnerForecast(days: 30, securedNet: 52500, expectedNet: 90000, reliable: false, method: 'Méthode.');

void main() {
  late _MockRepository repository;

  setUpAll(() {
    registerFallbackValue(StatisticsPeriod.month);
    registerFallbackValue(DateTime(2026));
    registerFallbackValue(ReportType.financial);
    registerFallbackValue(ReportFormat.pdf);
    registerFallbackValue(ReportFrequency.monthly);
  });

  setUp(() => repository = _MockRepository());

  Future<void> pump(WidgetTester tester, Widget screen, {FileSaver? save}) => pumpScreen(
        tester,
        screen,
        signedIn: true,
        overrides: [
          ownerToolsRepositoryProvider.overrideWithValue(repository),
          if (save != null) fileSaverProvider.overrideWithValue(save),
        ],
      );

  test('calls the owner routes', () async {
    final adapter = FakeHttpAdapter()
      ..enqueueJson(200, statisticsJson())
      ..enqueueJson(200, <String, dynamic>{})
      ..enqueueJson(201, promoJson())
      ..enqueueJson(201, <String, dynamic>{});
    final api = ApiOwnerToolsRepository(dio: fakeDio(adapter));

    final statistics = unwrap(await api.statistics(from: DateTime(2026, 11, 30), to: DateTime(2026, 12, 29)));
    expect(statistics.net, 52500);
    expect(statistics.vehicles.single.label, 'Toyota Corolla');
    expect(adapter.requests.last.queryParameters, {'from': '2026-11-30', 'to': '2026-12-29'});

    await api.decideAdvice('FILL:v1', apply: true);
    expect(adapter.requests.last.path, '/me/owner/advice/FILL%3Av1/decision');
    expect(adapter.requests.last.data, {'apply': true});

    await api.createPromoCode(
      code: 'ETE10',
      discountPercent: 10,
      start: DateTime(2026, 12, 30),
      end: DateTime(2027, 1, 29),
    );
    expect(adapter.requests.last.data,
        {'code': 'ETE10', 'discountPercent': 10, 'startDate': '2026-12-30', 'endDate': '2027-01-29'});

    await api.inviteManager('+2290190000004', {FleetPermission.calendar});
    expect(adapter.requests.last.data, {'phone': '+2290190000004', 'permissions': ['CALENDAR']});
  });

  test('a code says whether it still works', () {
    final now = DateTime(2027, 1, 5);
    expect(PromoCode.fromJson(promoJson()).stateAt(now), PromoCodeState.active);
    expect(PromoCode.fromJson(promoJson()).stateAt(DateTime(2027, 1, 29, 23)), PromoCodeState.active);
    expect(PromoCode.fromJson(promoJson()).stateAt(DateTime(2027, 1, 30)), PromoCodeState.ended);
    expect(PromoCode.fromJson(promoJson(disabledAt: '2027-01-01T00:00:00Z')).stateAt(now), PromoCodeState.disabled);
    expect(PromoCode.fromJson({...promoJson(), 'uses': 20}).stateAt(now), PromoCodeState.usedUp);
  });

  testWidgets('statistics: figures, forecast, another period', (tester) async {
    when(() => repository.statistics(from: any(named: 'from'), to: any(named: 'to')))
        .thenAnswer((_) async => Success(OwnerStatistics.fromJson(statisticsJson())));
    when(() => repository.forecast(any())).thenAnswer((_) async => const Success(forecast));
    await pump(tester, const OwnerStatisticsScreen());

    expect(find.text(formatFcfa(52500)), findsWidgets);
    expect(find.text('+12 % par rapport à la période précédente'), findsOneWidget);
    await tester.tap(find.text('7 jours'));
    await tester.pumpAndSettle();
    final periods = verify(() => repository.statistics(from: captureAny(named: 'from'), to: captureAny(named: 'to')))
        .captured
        .cast<DateTime>();
    expect(periods.last.difference(periods[periods.length - 2]).inDays, 6);
    await tester.scrollUntilVisible(find.text('Toyota Corolla'), 200, scrollable: find.byType(Scrollable).last);
    expect(find.text('Toyota Corolla'), findsOneWidget);
  });

  testWidgets('an advice is applied after a confirmation', (tester) async {
    when(repository.advice).thenAnswer((_) async => const Success([
          OwnerAdvice(key: 'k1', title: 'Lancez une promotion', explanation: '28 jours libres.', action: PromotionAdvice(10)),
        ]));
    when(() => repository.decideAdvice('k1', apply: true)).thenAnswer((_) async => const Success(null));
    await pump(tester, const OwnerAdviceScreen());
    await tester.tap(find.text('Appliquer'));
    await tester.pumpAndSettle();
    verifyNever(() => repository.decideAdvice(any(), apply: any(named: 'apply')));
    await tester.tap(find.text('Appliquer le conseil'));
    await tester.pumpAndSettle();
    verify(() => repository.decideAdvice('k1', apply: true)).called(1);
  });

  testWidgets('a promo code is stopped', (tester) async {
    when(repository.promoCodes).thenAnswer((_) async => Success([PromoCode.fromJson(promoJson())]));
    when(() => repository.disablePromoCode('p1')).thenAnswer((_) async => const Success(null));
    await pump(tester, const PromoCodesScreen());
    expect(find.text('ETE10'), findsOneWidget);
    expect(find.textContaining('3 utilisations sur 20'), findsOneWidget);
    await tester.tap(find.text('Arrêter ce code'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Arrêter le code'));
    await tester.pumpAndSettle();
    verify(() => repository.disablePromoCode('p1')).called(1);
  });

  testWidgets('a report is downloaded', (tester) async {
    DownloadedFile? saved;
    when(repository.reports).thenAnswer((_) async => Success([
          OwnerReport(id: 'r1', title: 'Rapport financier', format: 'PDF', createdAt: DateTime(2026, 12, 30), available: true),
        ]));
    when(repository.reportSchedules).thenAnswer((_) async => const Success([]));
    when(() => repository.reportFile('r1')).thenAnswer((_) async => Success(DownloadedFile(bytes: _bytes, filename: 'finances.pdf')));
    await pump(tester, const OwnerReportsScreen(), save: (file) async {
      saved = file;
      return '/docs/${file.filename}';
    });
    await tester.tap(find.text('Télécharger'));
    await tester.pumpAndSettle();
    expect(saved?.filename, 'finances.pdf');
    expect(find.textContaining('finances.pdf'), findsOneWidget);
  });

  testWidgets('a manager is removed; a refusal is explained', (tester) async {
    when(repository.managers).thenAnswer((_) async => const Success([
          FleetManager(id: 'm1', name: 'Awa', phoneMasked: '+229 ** 04', permissions: {FleetPermission.calendar}, active: true),
        ]));
    when(repository.managerActions).thenAnswer((_) async => const Success([]));
    when(() => repository.removeManager('m1'))
        .thenAnswer((_) async => const Failure(AppFailure(code: 'X', message: 'Retrait impossible.')));
    await pump(tester, const FleetManagersScreen());
    expect(find.text('Calendrier'), findsOneWidget);
    await tester.tap(find.text('Retirer l’accès'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Retirer'));
    await tester.pumpAndSettle();
    expect(find.text('Retrait impossible.'), findsOneWidget);
  });

  testWidgets('a manager opens the fleet of an owner, then leaves it', (tester) async {
    when(repository.memberships).thenAnswer((_) async => const Success([
          FleetMembership(id: 'm1', ownerId: 'o1', ownerName: 'Koffi', permissions: {FleetPermission.bookings}, active: true),
        ]));
    await pump(tester, const FleetMembershipsScreen());
    final container = ProviderScope.containerOf(tester.element(find.byType(FleetMembershipsScreen)));
    await tester.tap(find.text('Gérer ce parc'));
    await tester.pumpAndSettle();
    expect(container.read(actingForProvider)?.ownerId, 'o1');
    await tester.tap(find.text('Revenir à mon compte'));
    await tester.pumpAndSettle();
    expect(container.read(actingForProvider), isNull);
  });

  testWidgets('the fleet calendar names each period', (tester) async {
    when(() => repository.calendar(from: any(named: 'from'), to: any(named: 'to'))).thenAnswer((_) async => Success([
          FleetVehicle.fromJson({
            'vehicleId': 'v1',
            'label': 'Toyota Corolla',
            'plateNumber': 'AB1001RB',
            'entries': [
              {'id': 'b1', 'type': 'RESERVED', 'startAt': '2027-01-01T09:00:00Z', 'endAt': '2027-01-03T09:00:00Z'},
            ],
          }),
        ]));
    await pump(tester, const FleetCalendarScreen());
    expect(find.text('Toyota Corolla'), findsOneWidget);
    expect(find.textContaining('Réservé'), findsOneWidget);
  });
}

final _bytes = DownloadedFile.empty.bytes;
