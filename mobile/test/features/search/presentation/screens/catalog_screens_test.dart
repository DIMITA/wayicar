import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/search/domain/catalog_vehicle.dart';
import 'package:wayicar/features/search/domain/comparison.dart';
import 'package:wayicar/features/search/domain/favorites.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/presentation/catalog_vehicle_controller.dart';
import 'package:wayicar/features/search/presentation/screens/catalog_vehicle_screen.dart';
import 'package:wayicar/features/search/presentation/screens/compare_screen.dart';
import 'package:wayicar/features/search/presentation/screens/favorites_screen.dart';
import 'package:wayicar/features/search/presentation/search_results_controller.dart';
import 'package:wayicar/features/search/presentation/widgets/vehicle_sheet_widgets.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_records.dart';
import 'package:wayicar/shared/widgets/feedback.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';
import '../../search_fakes.dart';
import '../../search_fixtures.dart';
import '../../search_screen_harness.dart';

void main() {
  setUpAll(() {
    registerSearchFallbacks();
    registerFallbacks();
  });

  late SearchHarness harness;

  setUp(() {
    harness = SearchHarness();
    when(() => harness.repository.vehicle(any()))
        .thenAnswer((_) async => Success(CatalogVehicle.fromJson(publicVehicleJson())));
    when(() => harness.repository.availability(any(), any()))
        .thenAnswer((_) async => Success(PublicAvailability.fromJson(availabilityJson())));
    when(() => harness.repository.quote(any(), startAt: any(named: 'startAt'), endAt: any(named: 'endAt')))
        .thenAnswer((_) async => Success(VehicleQuote.fromJson(quoteJson())));
  });

  Future<void> scrollTo(WidgetTester tester, Finder finder) async {
    await tester.scrollUntilVisible(finder, 300, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
  }

  group('vehicle sheet', () {
    Future<void> pump(WidgetTester tester, {bool signedIn = true}) => harness.pump(
          tester,
          const CatalogVehicleScreen(vehicleId: 'v1'),
          signedIn: signedIn,
          stubs: [AppRoutes.bookingRequestPattern, AppRoutes.login],
        );

    Future<void> openDates(WidgetTester tester) async {
      await tester.tap(find.text('Choisir vos dates'));
      await tester.pumpAndSettle();
    }

    testWidgets('shows the public sheet: no address, the owner first name only', (tester) async {
      await pump(tester);

      expect(find.text('Toyota RAV4 · 2020'), findsOneWidget);
      expect(find.text('4,8'), findsOneWidget);
      expect(find.text('· 12 avis · Fidjrossè, Cotonou'), findsOneWidget);
      for (final spec in ['5 places', 'Automatique', 'Hybride', 'Climatisée']) {
        expect(find.text(spec), findsOneWidget);
      }
      expect(find.text('Awa'), findsOneWidget);
      await scrollTo(tester, find.text('580 L'));
      await scrollTo(tester, find.text('Climatisation'));
      await scrollTo(tester, find.text('Siège enfant'));
      expect(find.text('${formatFcfa(2000)} par jour'), findsOneWidget);
      await scrollTo(tester, find.textContaining('Zone approximative'));
      expect(find.text('Remise et retour entre 08h00 et 19h00'), findsOneWidget);
    });

    testWidgets('« Bon à savoir » states the deposit, the mileage and the cancellation', (tester) async {
      await pump(tester);

      await scrollTo(tester, find.text('Réservation instantanée'));
      expect(find.text('Caution de ${formatFcfa(100000)}'), findsOneWidget);
      expect(find.text('200 km par jour inclus'), findsOneWidget);
      expect(find.text('Au-delà : ${formatFcfa(150)} par km.'), findsOneWidget);
      expect(find.text('Annulation gratuite'), findsOneWidget);
      expect(find.text('Jusqu’à 24\u00a0h avant le départ.'), findsOneWidget);
      // Nothing is insured yet (D-091).
      expect(find.textContaining('Assurance'), findsNothing);
    });

    testWidgets('says nothing the API did not send', (tester) async {
      final json = {
        ...publicVehicleJson(instantBooking: false),
        'cancellation': null,
        'rating': {'average': null, 'count': 0},
        'equipment': <String>[],
        'pricing': {'dailyPrice': 45000, 'depositAmount': 0, 'includedKmPerDay': null},
      };
      when(() => harness.repository.vehicle(any()))
          .thenAnswer((_) async => Success(CatalogVehicle.fromJson(json)));
      await pump(tester);

      expect(find.text('Pas encore d’avis · Fidjrossè, Cotonou'), findsOneWidget);
      expect(find.text('Climatisée'), findsNothing);
      expect(find.text('Demander à réserver'), findsOneWidget);
      await scrollTo(tester, find.text('Kilométrage illimité'));
      expect(find.text('Sans caution'), findsOneWidget);
      expect(find.text('Annulation gratuite'), findsNothing);
      expect(find.text('Réservation instantanée'), findsNothing);
    });

    testWidgets('writing to the owner and sharing are announced for later', (tester) async {
      await pump(tester);

      await tester.tap(find.byTooltip('Partager'));
      await tester.pump();
      expect(find.text(comingSoonMessage), findsOneWidget);
      await tester.tap(find.text('Écrire'));
      await tester.pumpAndSettle();
      expect(find.text(comingSoonMessage), findsOneWidget);
    });

    testWidgets('opened directly, shows the approximate area sent by the API', (tester) async {
      await pump(tester);

      await scrollTo(tester, find.byType(ApproximateAreaMap));
      final map = tester.widget<ApproximateAreaMap>(find.byType(ApproximateAreaMap));
      expect(map.point, const GeoPoint(6.35, 2.38));
    });

    testWidgets('without position, no map', (tester) async {
      when(() => harness.repository.vehicle(any()))
          .thenAnswer((_) async => Success(CatalogVehicle.fromJson(publicVehicleJson(approximate: null))));
      await pump(tester);

      await scrollTo(tester, find.textContaining('Zone approximative'));
      expect(find.byType(ApproximateAreaMap), findsNothing);
    });

    testWidgets('without dates, invites to choose them; with dates, details the quote', (tester) async {
      harness.pickedPeriod = RentalPeriod(DateTime.utc(2026, 11, 2, 8), DateTime.utc(2026, 11, 5, 8));
      await pump(tester);

      await openDates(tester);
      expect(find.text('Total ${formatFcfa(130000)}'), findsOneWidget);

      await tester.tap(find.text('Total ${formatFcfa(130000)}'));
      await tester.pumpAndSettle();
      expect(find.text('2 nov. 09h00 → 5 nov. 09h00'), findsOneWidget);
      expect(find.text('Promotion'), findsOneWidget);
      expect(find.text(formatFcfa(130000)), findsWidgets);
      expect(find.text('Modifier les dates'), findsOneWidget);
    });

    testWidgets('the dates of the search are quoted at once', (tester) async {
      await pump(tester);
      final container = ProviderScope.containerOf(tester.element(find.byType(CatalogVehicleScreen)));
      await container.read(searchResultsProvider.notifier).search(
            const SearchCriteria(city: 'Cotonou').withPeriod(DateTime.utc(2026, 11, 2, 8), DateTime.utc(2026, 11, 5, 8)),
          );
      container.invalidate(rentalPeriodProvider('v1'));
      await tester.pumpAndSettle();

      expect(find.text('Total ${formatFcfa(130000)}'), findsOneWidget);
    });

    testWidgets('a vehicle unavailable on the dates cannot be booked', (tester) async {
      harness.pickedPeriod = RentalPeriod(DateTime.utc(2026, 11, 2, 8), DateTime.utc(2026, 11, 5, 8));
      when(() => harness.repository.quote(any(), startAt: any(named: 'startAt'), endAt: any(named: 'endAt')))
          .thenAnswer((_) async => Success(VehicleQuote.fromJson(quoteJson(available: false, reasons: ['BOOKED']))));
      await pump(tester);

      await openDates(tester);
      await tester.tap(find.text('Indisponible à ces dates'));
      await tester.pumpAndSettle();

      expect(find.text('Non disponible sur ces dates : Déjà réservé sur ces dates.'), findsOneWidget);
      final book = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Réserver'));
      expect(book.onPressed, isNull);
    });

    testWidgets('« Réserver » opens the booking request', (tester) async {
      await pump(tester);

      await tester.tap(find.widgetWithText(FilledButton, 'Réserver'));
      await tester.pumpAndSettle();

      expect(find.text(stubFor(AppRoutes.bookingRequestPattern)), findsOneWidget);
    });

    testWidgets('a visitor is asked to sign in before booking', (tester) async {
      await pump(tester, signedIn: false);

      await tester.tap(find.widgetWithText(FilledButton, 'Réserver'));
      await tester.pumpAndSettle();

      expect(find.text('Connectez-vous pour réserver ce véhicule.'), findsOneWidget);
    });

    testWidgets('shows the availability of the month', (tester) async {
      when(() => harness.repository.availability(any(), any())).thenAnswer((_) async => Success(
            PublicAvailability.fromJson(availabilityJson(unavailable: [
              {'startAt': '2026-10-22T00:00:00.000Z', 'endAt': '2026-10-23T00:00:00.000Z'},
            ])),
          ));
      Finder day(String label) =>
          find.byWidgetPredicate((widget) => widget is Semantics && widget.properties.label == label);
      await pump(tester);

      await scrollTo(tester, find.text('Indisponible'));
      expect(find.text('Octobre 2026'), findsOneWidget);
      expect(day('22 oct. 2026, indisponible'), findsOneWidget);
      expect(day('25 oct. 2026, disponible'), findsOneWidget);
      expect(day('19 oct. 2026, passé'), findsOneWidget);
    });

    testWidgets('a listing no longer online shows the API message', (tester) async {
      when(() => harness.repository.vehicle(any()))
          .thenAnswer((_) async => Failure(apiError('VEHICLE_NOT_FOUND', 'Véhicule introuvable.', status: 404)));
      await pump(tester);

      expect(find.text('Véhicule introuvable.'), findsOneWidget);
    });

    testWidgets('can be added to the comparison', (tester) async {
      await pump(tester);

      await scrollTo(tester, find.text('Comparer'));
      await tester.tap(find.text('Comparer'));
      await tester.pumpAndSettle();

      expect(harness.store.compareIds, ['v1']);
      expect(find.text('Ajouté à la comparaison.'), findsOneWidget);
    });
  });

  group('comparison', () {
    testWidgets('highlights the differences and flags the vehicle no longer online', (tester) async {
      harness.store.compareIds = ['v1', 'v2', 'v3'];
      when(() => harness.repository.compare(any(),
              startAt: any(named: 'startAt'), endAt: any(named: 'endAt'), position: any(named: 'position')))
          .thenAnswer((_) async => Success(Comparison.fromJson(comparisonJson())));
      await harness.pump(tester, const CompareScreen(), stubs: [AppRoutes.catalogVehiclePattern]);

      expect(find.text('Ce véhicule n’est plus disponible'), findsOneWidget);
      expect(find.text('Indisponible sur ces dates'), findsOneWidget);
      expect(find.text('Hilux'), findsOneWidget);
      expect(find.text('Marque'), findsOneWidget);

      await tester.tap(find.text('Afficher seulement les différences'));
      await tester.pumpAndSettle();
      expect(find.text('Marque'), findsNothing);
      expect(find.text('Modèle'), findsOneWidget);

      await tester.ensureVisible(find.text('Retirer').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Retirer').last);
      await tester.pumpAndSettle();
      expect(harness.store.compareIds, ['v1', 'v2']);
    });

    testWidgets('needs two vehicles', (tester) async {
      harness.store.compareIds = ['v1'];
      await harness.pump(tester, const CompareScreen());

      expect(find.text('Ajoutez un autre véhicule pour lancer la comparaison.'), findsOneWidget);
      verifyNever(() => harness.repository.compare(any(),
          startAt: any(named: 'startAt'), endAt: any(named: 'endAt'), position: any(named: 'position')));
    });
  });

  group('favourites', () {
    testWidgets('a visitor is invited to sign in', (tester) async {
      await harness.pump(tester, const FavoritesScreen(), signedIn: false);

      expect(find.text('Retrouvez vos coups de cœur'), findsOneWidget);
      verifyNever(() => harness.repository.favorites());
    });

    testWidgets('lists the favourites with their status, removing hides them', (tester) async {
      when(() => harness.repository.favoriteIds()).thenAnswer((_) async => const Success({'v1', 'v2'}));
      when(() => harness.repository.favorites()).thenAnswer((_) async => Success([
            FavoriteEntry.fromJson(favoriteJson()),
            FavoriteEntry.fromJson({...favoriteJson(id: 'v2', status: 'SUSPENDED')}),
          ]));
      await harness.pump(tester, const FavoritesScreen(), stubs: [AppRoutes.catalogVehiclePattern]);

      expect(find.text('Disponible'), findsOneWidget);
      expect(find.text('Suspendu'), findsOneWidget);

      await tester.tap(find.byIcon(Icons.favorite).first);
      await tester.pumpAndSettle();

      verify(() => harness.repository.removeFavorite('v1')).called(1);
      expect(find.text('Disponible'), findsNothing);
      expect(find.text('Retiré de vos favoris.'), findsOneWidget);
    });

    testWidgets('says when there is none yet', (tester) async {
      await harness.pump(tester, const FavoritesScreen());

      expect(find.text('Aucun favori pour l’instant'), findsOneWidget);
    });
  });
}
