import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/app.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_detail_screen.dart';
import 'package:wayicar/features/bookings/presentation/screens/bookings_screen.dart';

import '../../../helpers/mocks.dart';
import '../../../helpers/pump_app.dart';
import '../booking_fakes.dart';
import '../booking_fixtures.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  testWidgets('the « Réservations » tab lists the bookings and opens one', (tester) async {
    final repository = MockBookingRepository();
    when(() => repository.list(
          role: any(named: 'role'),
          statuses: any(named: 'statuses'),
          page: any(named: 'page'),
          pageSize: any(named: 'pageSize'),
        )).thenAnswer((_) async => Success(BookingPage.fromJson(bookingPageJson([bookingSummaryJson()]))));
    when(() => repository.fetch(bookingId)).thenAnswer((_) async => Success(Booking.fromJson(bookingJson())));
    usePhoneSurface(tester);
    await tester.pumpWidget(ProviderScope(
      retry: (_, _) => null,
      overrides: [
        ...baseOverrides(signedIn: true),
        authRepositoryProvider.overrideWithValue(MockAuthRepository()),
        ...bookingOverrides(repository: repository, store: InMemoryBookingLocalStore()),
      ],
      child: const WayicarApp(),
    ));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Réservations'));
    await tester.pumpAndSettle();
    expect(find.byType(BookingsScreen), findsOneWidget);

    await tester.tap(find.text('Toyota Corolla'));
    await tester.pumpAndSettle();
    expect(find.byType(BookingDetailScreen), findsOneWidget);
    expect(find.text('Réservations'), findsWidgets, reason: 'the detail keeps the tab bar');
  });
}
