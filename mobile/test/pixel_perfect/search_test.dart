import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/theme/app_colors.dart';
import 'package:wayicar/core/theme/app_typography.dart';
import 'package:wayicar/features/home/presentation/home_tab.dart';
import 'package:wayicar/features/notifications/presentation/notification_controllers.dart';
import 'package:wayicar/features/profile/presentation/current_user_controller.dart';
import 'package:wayicar/features/search/domain/catalog_vehicle.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/search/presentation/catalog_vehicle_controller.dart';
import 'package:wayicar/features/search/presentation/explore_controller.dart';
import 'package:wayicar/features/search/presentation/results_view.dart';
import 'package:wayicar/features/search/presentation/screens/catalog_vehicle_screen.dart';
import 'package:wayicar/features/search/presentation/screens/explore_screen.dart';
import 'package:wayicar/features/search/presentation/screens/search_results_screen.dart';
import 'package:wayicar/features/search/presentation/search_map_controller.dart';
import 'package:wayicar/features/search/presentation/search_results_controller.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_records.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../features/search/search_fakes.dart';
import '../features/search/search_fixtures.dart';
import '../features/search/search_screen_harness.dart';
import '../helpers/fixtures.dart';
import '../helpers/mocks.dart';
import 'support/capture.dart';

void main() {
  setUpAll(() {
    registerSearchFallbacks();
    registerFallbacks();
  });

  late SearchHarness harness;
  setUp(() => harness = SearchHarness());

  final start = DateTime(2026, 10, 24, 9);
  final criteria = const SearchCriteria(city: 'Cotonou, Bénin').withPeriod(start, start.add(const Duration(days: 3)));
  const filters = SearchFilters(transmissions: {'AUTOMATIC'}, equipment: {'AIR_CONDITIONING'});

  final rav4 = {
    ...resultJson(
      brand: 'Toyota',
      model: 'RAV4',
      badges: const [],
      ratingAverage: 4.9,
      ratingCount: 38,
      distanceKm: 2.1,
      mainPhotoUrl: 'rav4',
      period: {'days': 3, 'totalAmount': 105000, 'includedKm': 600},
    ),
    'location': {'countryCode': 'BJ', 'city': 'Cotonou', 'locationLabel': 'Haie Vive'},
  };
  /// The only result of the map, which is therefore centred on it.
  Map<String, dynamic> rav4At(GeoPoint point) => {
        ...rav4,
        'location': {
          ...rav4['location']! as Map<String, dynamic>,
          'approximate': {'latitude': point.latitude, 'longitude': point.longitude},
        },
      };
  final tucson = {
    ...resultJson(
      id: 'v2',
      brand: 'Hyundai',
      model: 'Tucson',
      dailyPrice: 30000,
      badges: const [],
      ratingAverage: 4.8,
      ratingCount: 21,
      distanceKm: 4.8,
      mainPhotoUrl: 'tucson',
      period: {'days': 3, 'totalAmount': 90000, 'includedKm': 600},
    ),
    'year': 2021,
    'location': {'countryCode': 'BJ', 'city': 'Cotonou', 'locationLabel': 'Akpakpa'},
  };

  Future<void> capture(WidgetTester tester, String name, Widget screen, List<Override> overrides,
          {Widget mapTiles = const SizedBox.shrink()}) => captureScreen(
        tester,
        name: name,
        screen: inTabBar(screen, HomeTab.explore),
        signedIn: true,
        mapTiles: mapTiles,
        homeIndicatorBottom: tabBarIndicatorBottom,
        overrides: [...harness.overrides, ...overrides],
      );

  testWidgets('05 · Explorer', (tester) async {
    harness.answerPreview([
      {...tucson, 'location': {'city': 'Cotonou', 'locationLabel': 'Cadjehoun'}},
      {...resultJson(id: 'v3', dailyPrice: 22000, ratingAverage: 4.9, mainPhotoUrl: 'corolla')},
      {...resultJson(id: 'v4', brand: 'Kia', model: 'Picanto', dailyPrice: 15000, ratingAverage: 4.7, mainPhotoUrl: 'picanto')},
    ]);
    await capture(tester, '05-explorer', const ExploreScreen(), [
      exploreDraftProvider.overrideWithBuild((_, _) => criteria),
      currentUserProvider.overrideWithBuild((_, _) => AppUser.fromJson({...userJson(), 'firstName': 'Boris'})),
      unreadCountProvider.overrideWithBuild((_, _) => 1),
    ]);
  });

  final results = SearchState(
    criteria: criteria.withFilters(filters),
    status: SearchStatus.ready,
    results: [VehicleResult.fromJson(rav4), VehicleResult.fromJson(tucson)],
    total: 24,
    page: 1,
  );

  testWidgets('06a · Résultats - liste', (tester) async {
    await capture(tester, '06a-resultats-liste', const SearchResultsScreen(), [
      searchResultsProvider.overrideWithBuild((_, _) => results),
    ]);
  });

  testWidgets('06b · Résultats - carte', (tester) async {
    final map = _DrawnMap();
    MapPoint point(String id, int price, Offset pixel) =>
        MapPoint(id: id, position: map.at(pixel), dailyPrice: price);
    final points = [
      point('p1', 30000, const Offset(281 + 37.5, 236 + 13)),
      point('p2', 15000, const Offset(260 + 36.5, 346 + 13)),
      point('p3', 22000, const Offset(29 + 37, 358 + 13)),
      point('p4', 28000, const Offset(63 + 37.5, 296 + 13)),
      point('p5', 40000, const Offset(195 + 37.5, 74 + 13)),
      point('p6', 25000, const Offset(59 + 37.5, 124 + 13)),
      point('v1', 35000, const Offset(139 + 43, 197 + 39)),
      for (var i = 0; i < 6; i++) point('g$i', 20000, const Offset(44, 80)),
    ];
    final onMap = SearchState(
      criteria: SearchCriteria(
        city: 'Cotonou, Bénin',
        position: map.at(const Offset(222, 294)),
        filters: filters,
      ).withPeriod(criteria.startAt!, criteria.endAt!),
      status: SearchStatus.ready,
      results: [VehicleResult.fromJson(rav4At(map.center))],
      total: 24,
      page: 1,
    );
    when(() => harness.repository.mapPoints(any()))
        .thenAnswer((_) async => Success(MapPoints(total: 24, truncated: false, points: points)));
    await capture(tester, '06b-resultats-carte', const SearchResultsScreen(), [
      resultsViewProvider.overrideWithBuild((_, _) => ResultsView.map),
      searchResultsProvider.overrideWithBuild((_, _) => onMap),
      searchMapProvider.overrideWithBuild((_, _) => const SearchMapState(selectedId: 'v1')),
    ], mapTiles: const _DrawnBackground());
  });

  testWidgets('07 · Fiche véhicule', (tester) async {
    final sheet = {
      ...publicVehicleJson(instantBooking: false),
      'year': 2019,
      'energy': 'PETROL',
      'location': {'countryCode': 'BJ', 'city': 'Cotonou', 'locationLabel': 'Haie Vive', 'timezone': 'Africa/Porto-Novo'},
      'photos': [
        for (var i = 0; i < 8; i++) {'id': 'p$i', 'url': 'rav4', 'angle': 'FRONT'},
      ],
      'owner': {'firstName': 'Sènan'},
      'rating': {'average': 4.9, 'count': 38},
    };
    (sheet['pricing']! as Map<String, dynamic>)['dailyPrice'] = 35000;
    when(() => harness.repository.vehicle(any())).thenAnswer((_) async => Success(CatalogVehicle.fromJson(sheet)));
    when(() => harness.repository.quote(any(), startAt: any(named: 'startAt'), endAt: any(named: 'endAt')))
        .thenAnswer((_) async => Success(VehicleQuote.fromJson({...quoteJson(), 'totalAmount': 105000})));
    await captureScreen(
      tester,
      name: '07-fiche-vehicule',
      screen: const CatalogVehicleScreen(vehicleId: 'v1'),
      signedIn: true,
      overrides: [
        ...harness.overrides,
        rentalPeriodProvider('v1').overrideWithBuild((_, _) => RentalPeriod(criteria.startAt!, criteria.endAt!)),
      ],
    );
  });
}

/// Places the drawn pixels of the 393 × 542 map at zoom 13 around Cotonou.
class _DrawnMap {
  static const _zoom = 13.0;
  static const _size = Size(393, 542);
  static final _world = 256 * math.pow(2, _zoom).toDouble();
  // Chosen so that no two drawn markers share a cell of the clustering grid.
  static final _origin = Offset(_x(2.4), _y(6.37));

  static double _x(double longitude) => (longitude + 180) / 360 * _world;

  static double _y(double latitude) {
    final rad = latitude * math.pi / 180;
    return (1 - math.log(math.tan(rad) + 1 / math.cos(rad)) / math.pi) / 2 * _world;
  }

  GeoPoint at(Offset pixel) {
    final world = _origin + pixel;
    final n = math.pi * (1 - 2 * world.dy / _world);
    return GeoPoint(math.atan((math.exp(n) - math.exp(-n)) / 2) * 180 / math.pi, world.dx / _world * 360 - 180);
  }

  GeoPoint get center => at(_size.center(Offset.zero));
}

/// « Fond de carte » and its district names: the real map shows tiles.
class _DrawnBackground extends StatelessWidget {
  const _DrawnBackground();

  static const _districts = [
    ('Fidjrossè', Offset(14, 338)),
    ('Cadjehoun', Offset(30, 200)),
    ('Haie Vive', Offset(150, 246)),
    ('Ganhi', Offset(186, 350)),
    ('Akpakpa', Offset(300, 214)),
  ];

  @override
  Widget build(BuildContext context) => ColoredBox(
        color: const Color(0xFFF1F0EB),
        child: Stack(
          children: [
            SvgPicture.string(File('test/pixel_perfect/chrome/fond_de_carte.svg').readAsStringSync(), width: 393, height: 542),
            for (final (name, at) in _districts)
              Positioned(left: at.dx, top: at.dy, child: Text(name.toUpperCase(), style: AppTypography.surtitre11)),
            Positioned(
              left: 303,
              top: 62,
              child: Text('LAC NOKOUÉ', style: AppTypography.surtitre11.copyWith(color: AppColors.bleu700)),
            ),
          ],
        ),
      );
}
