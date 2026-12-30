import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/home/presentation/home_tab.dart';
import 'package:wayicar/features/owner/presentation/screens/owner_dashboard_screen.dart';
import 'package:wayicar/features/payments/data/payments_providers.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/payments/presentation/screens/earnings_screen.dart';
import 'package:wayicar/features/vehicles/data/vehicle_local_store.dart';
import 'package:wayicar/features/vehicles/data/vehicle_providers.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_calendar.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_drafts.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_calendar_screen.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_wizard_screen.dart';
import 'package:wayicar/shared/models/app_user.dart';
import 'package:wayicar/shared/models/paged_result.dart';

import '../features/bookings/booking_fakes.dart';
import '../features/bookings/booking_fixtures.dart';
import '../features/bookings/booking_screen_harness.dart';
import '../features/payments/payment_fakes.dart';
import '../features/payments/payment_fixtures.dart';
import '../features/vehicles/vehicle_fakes.dart';
import '../features/vehicles/vehicle_fixtures.dart';
import '../helpers/fixtures.dart';
import 'support/capture.dart';

/// 09:38 in Cotonou: 1 h 52 before the 11:30 of the frame.
final _now = DateTime.utc(2026, 10, 24, 8, 38);

/// A booking received by Sènan. [model] is « RAV4 » (v1) or « Picanto » (v2).
Map<String, dynamic> _booking(
  String id,
  String renter, {
  required String status,
  required String start,
  required String end,
  required int payout,
  String model = 'RAV4',
  int days = 2,
  String? deadline,
}) =>
    {
      ...bookingSummaryJson(
        id: id,
        status: status,
        role: 'OWNER',
        counterpart: renter,
        ownerPayoutAmount: payout,
        days: days,
        deadlineAt: deadline,
      ),
      'reference': 'WC-7K3M9QXA',
      'vehicle': {
        'id': model == 'RAV4' ? 'v1' : 'v2',
        'brand': model == 'RAV4' ? 'Toyota' : 'Kia',
        'model': model,
        'mainPhotoUrl': model == 'RAV4' ? 'rav4' : 'picanto',
        'timezone': 'Africa/Porto-Novo',
      },
      'startAt': '${start}T08:00:00.000Z',
      'endAt': '${end}T17:00:00.000Z',
    };

/// Bars of the frame: 22, 32, 27, 44, 52 and 64 high.
final _pastMonths = [
  for (final (month, height) in [('05', 22), ('06', 32), ('07', 27), ('08', 44), ('09', 54.2), ('10', 64)])
    _booking(
      'm$month',
      'Boris',
      status: 'COMPLETED',
      start: '2026-$month-03',
      end: '2026-$month-05',
      payout: (342000 * height / 64).round(),
    ),
];

final _request = _booking(
  'b7',
  'Afiavi',
  status: 'PENDING_OWNER',
  start: '2026-11-07',
  end: '2026-11-08',
  payout: 63000,
  deadline: '2026-10-24T10:30:00.000Z',
);

final _rental = _booking(
  'b1',
  'Boris',
  status: 'IN_PROGRESS',
  start: '2026-10-24',
  end: '2026-10-27',
  payout: 94500,
  days: 3,
);

Map<String, dynamic> _vehicle({List<Map<String, dynamic>>? photos}) => {
      ...vehicleJson(status: photos == null ? 'PUBLISHED' : 'DRAFT', model: 'RAV4', photos: photos),
      'mainPhotoUrl': 'rav4',
    };

void main() {
  setUpAll(() {
    registerBookingFallbacks();
    registerVehicleFallbacks();
    registerPaymentFallbacks();
  });

  Future<void> capture(
    WidgetTester tester, {
    required String name,
    required Widget screen,
    List<Map<String, dynamic>> bookings = const [],
    Map<String, dynamic>? vehicle,
    List<Map<String, dynamic>> calendar = const [],
    VehicleWizardDraft wizard = VehicleWizardDraft.empty,
    MockPaymentsRepository? payments,
    double? homeIndicatorBottom,
    DateTime? now,
    Future<void> Function()? prepare,
  }) async {
    final vehicles = MockVehicleRepository();
    final shown = Vehicle.fromJson(vehicle ?? _vehicle());
    final catalog = catalogJson();
    // The frame asks for six photos: the minimum is a setting of the API.
    (catalog['limits'] as Map<String, dynamic>)['minPhotos'] = 6;
    when(vehicles.fetchCatalog).thenAnswer((_) async => Success(VehicleCatalog.fromJson(catalog)));
    when(() => vehicles.fetch(any())).thenAnswer((_) async => Success(shown));
    when(() => vehicles.fetchPhotos(any())).thenAnswer((_) async => Success(shown.photos));
    when(vehicles.fetchMine).thenAnswer((_) async => Success([
          shown.toSummary(),
          VehicleSummary.fromJson({
            ...summaryJson(id: 'v2', status: 'PUBLISHED', brand: 'Kia', model: 'Picanto', dailyPrice: 15000),
            'year': 2020,
            'mainPhotoUrl': 'picanto',
          }),
        ]));
    when(() => vehicles.fetchCalendar(any(), any()))
        .thenAnswer((_) async => Success(VehicleCalendar.fromJson(calendarJson(entries: calendar))));
    final store = InMemoryVehicleLocalStore()
      ..catalog = VehicleCatalog.fromJson(catalog)
      ..wizards['u1'] = wizard;

    final harness = BookingHarness()
      ..now = now ?? _now
      ..user = AppUser.fromJson(
        userJson(firstName: 'Sènan', lastName: 'Houndji', roles: const ['DRIVER', 'OWNER'], kycStatus: 'VERIFIED'),
      )
      ..operators = const [PaymentOperator.wave, PaymentOperator.mtn, PaymentOperator.moov]
      ..extraOverrides = [
        vehicleRepositoryProvider.overrideWithValue(vehicles),
        vehicleLocalStoreProvider.overrideWithValue(store),
        if (payments != null) paymentsRepositoryProvider.overrideWithValue(payments),
      ];
    when(() => harness.repository.list(
          role: any(named: 'role'),
          statuses: any(named: 'statuses'),
          page: any(named: 'page'),
          pageSize: any(named: 'pageSize'),
        )).thenAnswer((_) async => Success(BookingPage.fromJson(bookingPageJson(bookings))));
    await captureScreen(
      tester,
      name: name,
      screen: screen,
      signedIn: true,
      homeIndicatorBottom: homeIndicatorBottom ?? 8,
      overrides: harness.overrides,
      prepare: prepare,
    );
  }

  testWidgets('15 · Propriétaire, tableau de bord', (tester) => capture(
        tester,
        name: '15-proprietaire-tableau-de-bord',
        screen: inTabBar(const OwnerDashboardScreen(), HomeTab.profile),
        homeIndicatorBottom: tabBarIndicatorBottom,
        bookings: [_request, _rental, ..._pastMonths],
      ));

  testWidgets('16 · Ajouter un véhicule, photos', (tester) => capture(
        tester,
        name: '16-ajouter-un-vehicule-photos',
        screen: const VehicleWizardScreen(),
        wizard: const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.photos),
        vehicle: _vehicle(photos: [
          {...photoJson(), 'url': 'rav4'},
          {...photoJson(id: 'p2', position: 1, angle: 'REAR'), 'url': 'rav4_arriere'},
        ]),
      ));

  testWidgets('19 · Propriétaire, calendrier et prix', (tester) => capture(
        tester,
        name: '19-proprietaire-calendrier-et-prix',
        screen: const VehicleCalendarScreen(vehicleId: 'v1'),
        bookings: [_request],
        calendar: [
          entryJson(startAt: '2026-11-13T23:00:00.000Z', endAt: '2026-11-15T23:00:00.000Z'),
          entryJson(id: 'r1', type: 'RESERVED', startAt: '2026-11-20T08:00:00.000Z', endAt: '2026-11-22T17:00:00.000Z'),
        ],
        // Without a tap: the button keeps its focus colour after one.
        prepare: () async => tester
            .widget<IconButton>(find.ancestor(of: find.byTooltip('Mois suivant'), matching: find.byType(IconButton)))
            .onPressed!(),
      ));

  testWidgets('20 · Propriétaire, versements', (tester) {
    final payments = MockPaymentsRepository();
    Map<String, dynamic> paid(String id, String bookingId, int amount) => {
          ...payoutJson(id: id, amount: amount),
          'operator': 'WAVE',
          'items': [
            {'bookingId': bookingId, 'bookingReference': 'WC-7K3M9QXA', 'amount': amount},
          ],
        };
    when(payments.payoutOverview).thenAnswer((_) async => Success(PayoutOverview.fromJson(overviewJson(
          available: 0,
          pending: 94500,
          earnings: [
            {'bookingId': 'b1', 'reference': 'WC-7K3M9QXA', 'balance': 94500, 'wait': 'BOOKING_NOT_FINISHED'},
          ],
        ))));
    when(payments.payoutAccount).thenAnswer((_) async => Success(PayoutAccount.fromJson({
          ...payoutAccountJson(operator: 'WAVE'),
          'phoneMasked': '+229 01 ** ** 34 56',
        })));
    when(() => payments.payouts(page: any(named: 'page'), pageSize: any(named: 'pageSize'))).thenAnswer(
      (_) async => Success(PagedResult.fromJson(
        pageJson([paid('po1', 'b2', 27000), paid('po2', 'b3', 63000)]),
        Payout.fromJson,
      )),
    );
    return capture(
      tester,
      name: '20-proprietaire-versements',
      screen: const EarningsScreen(),
      payments: payments,
      bookings: [
        _rental,
        _booking('b2', 'Romaric', status: 'COMPLETED', start: '2026-10-17', end: '2026-10-19', payout: 27000, model: 'Picanto'),
        _booking('b3', 'Afiavi', status: 'COMPLETED', start: '2026-10-10', end: '2026-10-12', payout: 63000),
      ],
    );
  });
}
