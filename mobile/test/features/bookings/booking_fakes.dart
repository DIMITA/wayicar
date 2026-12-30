import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/features/payments/data/payments_local_store.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/clock.dart';
import 'package:wayicar/features/bookings/data/booking_local_store.dart';
import 'package:wayicar/features/bookings/data/booking_providers.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/bookings/domain/booking_repository.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/payments/presentation/payment_operators_controller.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/shared/data/cached.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../payments/payment_fakes.dart';
import '../../helpers/fixtures.dart';
import '../../helpers/mocks.dart';
import 'booking_fixtures.dart';

class MockBookingRepository extends Mock implements BookingRepository {}

/// 20 October 2026, 10:00 UTC: two hours before the owner deadline of the
/// fixtures.
final bookingNow = DateTime.utc(2026, 10, 20, 10);

const offlineFailure = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

AppFailure bookingFailure(String code, String message, {int status = 409, Map<String, dynamic>? details}) =>
    AppFailure(code: code, message: message, statusCode: status, details: details);

class InMemoryBookingLocalStore implements BookingLocalStore {
  final Map<String, Cached<List<BookingSummary>>> lists = {};
  final Map<String, Cached<Booking>> bookings = {};

  @override
  Cached<List<BookingSummary>>? readList(String userId, String filterKey) => lists['$userId:$filterKey'];

  @override
  Future<void> writeList(String userId, String filterKey, List<BookingSummary> items, DateTime savedAt) async =>
      lists['$userId:$filterKey'] = Cached(items, savedAt);

  @override
  Cached<Booking>? readBooking(String userId, String bookingId) => bookings['$userId:$bookingId'];

  @override
  Future<void> writeBooking(String userId, Booking booking, DateTime savedAt) async =>
      bookings['$userId:${booking.id}'] = Cached(booking, savedAt);
}

void registerBookingFallbacks() {
  registerFallbackValue(BookingDraft(
    vehicleId: 'v1',
    startAt: DateTime.utc(2026),
    endAt: DateTime.utc(2026, 1, 2),
    options: const {},
    expectedTotalAmount: 0,
  ));
  registerFallbackValue(const PaymentRequest(operator: PaymentOperator.mtn));
  registerFallbackValue(CancellationReason.other);
  registerFallbackValue(DisputeReason.other);
  registerFallbackValue(RefusalReason.other);
  registerFallbackValue(BookingRole.renter);
  registerFallbackValue(DateTime.utc(2026));
}

Booking sampleBooking({String status = 'PENDING_OWNER', String role = 'RENTER', List<String> actions = const ['CANCEL']}) =>
    Booking.fromJson(bookingJson(status: status, role: role, actions: actions));

/// A signed-in, verified and complete user `u1`.
AppUser verifiedUser({List<String> roles = const ['DRIVER']}) => sampleUser(roles: roles, kycStatus: 'VERIFIED');

MockProfileRepository profileOf(AppUser user) {
  final profile = MockProfileRepository();
  when(() => profile.cachedUser()).thenReturn(user);
  when(() => profile.fetchMe()).thenAnswer((_) async => Success(user));
  return profile;
}

List<Override> bookingOverrides({
  required BookingRepository repository,
  required BookingLocalStore store,
  AppUser? user,
  DateTime Function()? clock,
  bool? online,
  List<PaymentOperator> operators = PaymentOperator.fallback,
}) =>
    [
      paymentOperatorsProvider.overrideWith(() => FixedPaymentOperators(operators)),
      paymentsLocalStoreProvider.overrideWithValue(InMemoryOfflineCopyStore()),
      if (online != null) connectivityProvider.overrideWith((ref) => Stream.value(online)),
      bookingRepositoryProvider.overrideWithValue(repository),
      bookingLocalStoreProvider.overrideWithValue(store),
      profileRepositoryProvider.overrideWithValue(profileOf(user ?? verifiedUser())),
      clockProvider.overrideWithValue(clock ?? () => bookingNow),
    ];

/// `GET /payments/operators` already answered.
class FixedPaymentOperators extends PaymentOperatorsController {
  FixedPaymentOperators(this.operators);

  final List<PaymentOperator> operators;

  @override
  Future<List<PaymentOperator>> build() async => operators;
}
