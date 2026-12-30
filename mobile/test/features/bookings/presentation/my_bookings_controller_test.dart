import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/presentation/my_bookings_controller.dart';
import 'package:wayicar/features/profile/presentation/current_user_controller.dart';
import 'package:wayicar/shared/data/cached.dart';

import '../../../helpers/test_container.dart';
import '../booking_fakes.dart';
import '../booking_fixtures.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late MockBookingRepository repository;
  late InMemoryBookingLocalStore store;

  setUp(() {
    repository = MockBookingRepository();
    store = InMemoryBookingLocalStore();
  });

  void answer(List<Map<String, dynamic>> items, {int total = -1, int page = 1, BookingRole? role}) =>
      when(() => repository.list(
            role: role ?? any(named: 'role'),
            statuses: any(named: 'statuses'),
            page: page,
            pageSize: bookingsPageSize,
          )).thenAnswer((_) async => Success(BookingPage.fromJson(bookingPageJson(items, total: total, page: page))));

  Future<ProviderContainer> container() async {
    final c = makeContainer(signedIn: true, overrides: bookingOverrides(repository: repository, store: store));
    await c.read(currentUserProvider.future);
    c.listen(myBookingsProvider, (_, _) {});
    await pumpEventQueue();
    return c;
  }

  test('loads the first page and keeps it offline', () async {
    answer([bookingSummaryJson()], total: 25);
    final c = await container();

    final state = c.read(myBookingsProvider);
    expect(state.items.value!.single.id, bookingId);
    expect(state.hasMore, isTrue);
    expect(state.savedAt, isNull);
    expect(store.lists['u1:ALL:upcoming']!.value, hasLength(1));
  });

  test('loads the next page', () async {
    answer([bookingSummaryJson()], total: 25);
    answer([bookingSummaryJson(id: 'b2')], total: 25, page: 2);
    final c = await container();

    await c.read(myBookingsProvider.notifier).loadMore();

    final state = c.read(myBookingsProvider);
    expect(state.items.value!.map((item) => item.id), [bookingId, 'b2']);
    expect(state.hasMore, isFalse);
  });

  test('filters by role and status group', () async {
    answer([bookingSummaryJson()]);
    final c = await container();
    final notifier = c.read(myBookingsProvider.notifier);

    notifier.setRole(BookingRole.owner);
    await pumpEventQueue();
    notifier.setGroup(BookingStatusGroup.past);
    await pumpEventQueue();

    verify(() => repository.list(
          role: BookingRole.owner,
          statuses: BookingStatusGroup.past.statuses,
          page: 1,
          pageSize: bookingsPageSize,
        )).called(1);
    expect(c.read(myBookingsProvider).filterKey, 'OWNER:past');
  });

  test('the count of « À venir » stays while another tab is shown', () async {
    answer([bookingSummaryJson()], total: 25);
    final c = await container();
    answer([], total: 0);

    c.read(myBookingsProvider.notifier).setGroup(BookingStatusGroup.past);
    await pumpEventQueue();

    expect(c.read(myBookingsProvider).upcomingCount, 25);
  });

  test('offline: the copy is shown with its date', () async {
    store.lists['u1:ALL:upcoming'] =
        Cached([BookingSummary.fromJson(bookingSummaryJson(status: 'CONFIRMED'))], DateTime.utc(2026, 10, 19, 8));
    when(() => repository.list(
          role: any(named: 'role'),
          statuses: any(named: 'statuses'),
          page: any(named: 'page'),
          pageSize: any(named: 'pageSize'),
        )).thenAnswer((_) async => const Failure(offlineFailure));
    final c = await container();

    final state = c.read(myBookingsProvider);
    expect(state.items.value!.single.status, BookingStatus.confirmed);
    expect(state.savedAt, DateTime.utc(2026, 10, 19, 8));
  });

  test('offline without copy: an error to retry', () async {
    when(() => repository.list(
          role: any(named: 'role'),
          statuses: any(named: 'statuses'),
          page: any(named: 'page'),
          pageSize: any(named: 'pageSize'),
        )).thenAnswer((_) async => const Failure(offlineFailure));
    final c = await container();

    expect(c.read(myBookingsProvider).items.error, offlineFailure);
  });
}
