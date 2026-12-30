import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/presentation/screens/bookings_screen.dart';
import 'package:wayicar/shared/data/cached.dart';

import '../../../../helpers/pump_app.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';

Future<void> tapChip(WidgetTester tester, String label) async {
  await tester.ensureVisible(find.text(label));
  await tester.pumpAndSettle();
  await tester.tap(find.text(label));
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;

  setUp(() => harness = BookingHarness());

  void answer(List<Map<String, dynamic>> items, {int total = -1, int page = 1}) => when(() => harness.repository.list(
        role: any(named: 'role'),
        statuses: any(named: 'statuses'),
        page: page,
        pageSize: any(named: 'pageSize'),
      )).thenAnswer((_) async => Success(BookingPage.fromJson(bookingPageJson(items, total: total, page: page))));

  testWidgets('lists the bookings and opens one', (tester) async {
    answer([bookingSummaryJson()]);
    await harness.pump(tester, const BookingsScreen(), stubs: [AppRoutes.bookingPattern]);

    expect(find.text('Toyota Corolla'), findsOneWidget);
    expect(find.text('En attente'), findsOneWidget);
    expect(find.text('2 nov. 10:00 → 4 nov. 10:00'), findsOneWidget);
    expect(find.text('À venir (1)'), findsOneWidget);
    expect(find.text('Locataire'), findsNothing, reason: 'no role filter for a renter only');

    await tester.tap(find.text('Toyota Corolla'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.bookingPattern)), findsOneWidget);
  });

  testWidgets('an owner sees the requests received', (tester) async {
    harness.user = verifiedUser(roles: const ['DRIVER', 'OWNER']);
    answer([bookingSummaryJson(role: 'OWNER', counterpart: 'Awa', ownerPayoutAmount: 52500)]);
    await harness.pump(tester, const BookingsScreen());

    await tapChip(tester, 'Propriétaire');

    verify(() => harness.repository.list(
          role: BookingRole.owner,
          statuses: BookingStatusGroup.upcoming.statuses,
          page: 1,
          pageSize: any(named: 'pageSize'),
        )).called(1);
    expect(find.textContaining('Répondez à Awa'), findsOneWidget);
    expect(find.text('Revenu prévu ${formatFcfa(52500)}'), findsOneWidget);
  });

  testWidgets('loads more bookings on demand', (tester) async {
    answer([bookingSummaryJson()], total: 25);
    answer([bookingSummaryJson(id: 'b2')], total: 25, page: 2);
    await harness.pump(tester, const BookingsScreen());

    await tester.tap(find.text('Afficher plus de réservations'));
    await tester.pumpAndSettle();

    expect(find.text('Toyota Corolla'), findsNWidgets(2));
    expect(find.text('Afficher plus de réservations'), findsNothing);
  });

  testWidgets('offline: the last copy, with its date', (tester) async {
    harness.store.lists['u1:ALL:upcoming'] =
        Cached([BookingSummary.fromJson(bookingSummaryJson(status: 'CONFIRMED'))], DateTime.utc(2026, 10, 19, 8));
    when(() => harness.repository.list(
          role: any(named: 'role'),
          statuses: any(named: 'statuses'),
          page: any(named: 'page'),
          pageSize: any(named: 'pageSize'),
        )).thenAnswer((_) async => const Failure(offlineFailure));
    await harness.pump(tester, const BookingsScreen(), online: false);

    expect(find.textContaining('Hors connexion - données du 19 oct. 2026'), findsOneWidget);
    expect(find.text('Confirmée'), findsOneWidget);
  });

  testWidgets('says when there is nothing yet', (tester) async {
    answer([]);
    await harness.pump(tester, const BookingsScreen());

    expect(find.textContaining('Vous n’avez pas de réservation à venir'), findsOneWidget);
  });

  testWidgets('a confirmed booking: message and cancellation', (tester) async {
    answer([bookingSummaryJson(status: 'CONFIRMED')]);
    await harness.pump(tester, const BookingsScreen(), stubs: [AppRoutes.bookingInspectionPattern, AppRoutes.conversationPattern]);

    expect(find.text('Annuler la réservation'), findsOneWidget);
    await tester.tap(find.text('Écrire à Koffi'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.conversationPattern)), findsOneWidget);
  });

  testWidgets('a confirmed booking leads to the departure inspection', (tester) async {
    answer([bookingSummaryJson(status: 'CONFIRMED')]);
    await harness.pump(tester, const BookingsScreen(), stubs: [AppRoutes.bookingInspectionPattern]);

    await tester.tap(find.text('État des lieux de départ'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.bookingInspectionPattern)), findsOneWidget);
  });

  testWidgets('the tabs ask the API for their statuses', (tester) async {
    answer([]);
    await harness.pump(tester, const BookingsScreen());

    await tester.tap(find.text('Passées'));
    await tester.pumpAndSettle();

    verify(() => harness.repository.list(
          role: null,
          statuses: BookingStatusGroup.past.statuses,
          page: 1,
          pageSize: any(named: 'pageSize'),
        )).called(1);
    expect(find.text('Aucune réservation passée.'), findsOneWidget);
  });
}
