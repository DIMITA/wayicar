import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/state/current_user_id.dart';
import '../../../shared/state/offline_guard.dart';
import '../data/booking_local_store.dart';
import '../data/booking_providers.dart';
import '../domain/booking.dart';
import '../domain/booking_codes.dart';
import '../domain/booking_repository.dart';
import '../domain/booking_rules.dart';
import 'my_bookings_controller.dart';

@immutable
class BookingDetail {
  const BookingDetail(this.booking, {this.savedAt});

  final Booking booking;

  /// Set while the screen shows the offline copy: the time it was fetched.
  final DateTime? savedAt;
}

/// How often a pending Mobile Money payment is re-read: often enough to
/// confirm quickly, light enough for 3G.
final bookingPollIntervalProvider = Provider<Duration>((ref) => const Duration(seconds: 5));

/// Re-reads stop this long after the payment deadline: a late confirmation
/// is refunded by the API, the screen then shows the expired booking.
const _pollGrace = Duration(minutes: 2);

/// One booking (MFC-05G): the offline copy first, then the API. Every action
/// requires the network and returns its failure, ready to display.
class BookingDetailController extends AsyncNotifier<BookingDetail> {
  BookingDetailController(this.bookingId);

  final String bookingId;

  Timer? _poll;
  String? _watchedChange;

  BookingRepository get _repository => ref.read(bookingRepositoryProvider);

  bool get isWatchingPayment => _poll != null;

  @override
  Future<BookingDetail> build() async {
    ref.onDispose(_stopWatching);
    final userId = ref.watch(currentUserIdProvider);
    final cached = userId == null ? null : ref.read(bookingLocalStoreProvider).readBooking(userId, bookingId);
    if (cached != null) {
      unawaited(Future.microtask(refresh));
      return BookingDetail(cached.value, savedAt: cached.savedAt);
    }
    return switch (await _repository.fetch(bookingId)) {
      Success(:final value) => BookingDetail(_remember(value)),
      Failure(:final failure) => throw failure,
    };
  }

  /// Keeps what is shown when the network is down.
  Future<AppFailure?> refresh() async {
    final result = await _repository.fetch(bookingId);
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        _show(value);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  Future<AppFailure?> accept({String? message}) => _apply(() => _repository.accept(bookingId, message: message));

  Future<AppFailure?> refuse({RefusalReason? reason, String? message}) =>
      _apply(() => _repository.refuse(bookingId, reason: reason, message: message));

  Future<AppFailure?> cancel(CancellationReason reason, {String? message}) =>
      _apply(() => _repository.cancel(bookingId, reason: reason, message: message));

  Future<AppFailure?> announceDelivery() => _apply(() => _repository.announceDelivery(bookingId));

  Future<AppFailure?> confirmDelivery() => _apply(() => _repository.confirmDelivery(bookingId));

  Future<AppFailure?> openDispute(DisputeReason reason, String description, {int? claimedAmount}) => _apply(
        () => _repository.openDispute(bookingId, reason: reason, description: description, claimedAmount: claimedAmount),
      );

  Future<(BookingChange?, AppFailure?)> requestChange({DateTime? startAt, DateTime? endAt, String? message}) async {
    if (offlineGuard(ref) case final offline?) return (null, offline);
    final result = await _repository.requestChange(bookingId, startAt: startAt, endAt: endAt, message: message);
    switch (result) {
      case Success(:final value):
        await refresh();
        return (value, null);
      case Failure(:final failure):
        return (null, failure);
    }
  }

  Future<AppFailure?> acceptChange(String changeId) => _changeCall(() => _repository.acceptChange(bookingId, changeId));

  Future<AppFailure?> refuseChange(String changeId) => _changeCall(() => _repository.refuseChange(bookingId, changeId));

  Future<AppFailure?> withdrawChange(String changeId) =>
      _changeCall(() => _repository.withdrawChange(bookingId, changeId));

  /// Starts the Mobile Money payment, then re-reads the booking until the
  /// operator's answer arrives (or the deadline passes).
  Future<AppFailure?> pay(PaymentRequest request, {String? changeId}) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await _repository.pay(bookingId, request, changeId: changeId);
    if (result case Failure(:final failure)) return failure;
    await refresh();
    if (ref.mounted) watchPayment(changeId: changeId);
    return null;
  }

  /// Also called when the screen opens on a payment already pending.
  void watchPayment({String? changeId}) {
    _stopWatching();
    _watchedChange = changeId;
    if (!_awaitingPayment()) return;
    _poll = Timer.periodic(ref.read(bookingPollIntervalProvider), (_) => refresh());
  }

  void _stopWatching() {
    _poll?.cancel();
    _poll = null;
  }

  bool _awaitingPayment() {
    final booking = state.value?.booking;
    if (booking == null) return false;
    return paymentPhaseOf(booking, changeId: _watchedChange) == PaymentPhase.awaitingConfirmation;
  }

  bool _pastDeadline(Booking booking) {
    final deadline = paymentDeadlineOf(booking, changeId: _watchedChange);
    return deadline != null && ref.read(clockProvider)().isAfter(deadline.add(_pollGrace));
  }

  Future<AppFailure?> _apply(Future<Result<Booking>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        _show(value);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  Future<AppFailure?> _changeCall(Future<Result<BookingChange>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (result case Failure(:final failure)) return failure;
    await refresh();
    return null;
  }

  void _show(Booking booking) {
    final previous = state.value?.booking;
    state = AsyncData(BookingDetail(_remember(booking)));
    // « Mes réservations » shows the status: reload it when it moved.
    if (previous != null && previous.status != booking.status) ref.invalidate(myBookingsProvider);
    if (_poll != null && (!_awaitingPayment() || _pastDeadline(booking))) _stopWatching();
  }

  Booking _remember(Booking booking) {
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) {
      unawaited(ref.read(bookingLocalStoreProvider).writeBooking(userId, booking, ref.read(clockProvider)()));
    }
    return booking;
  }
}

final bookingDetailProvider =
    AsyncNotifierProvider.autoDispose.family<BookingDetailController, BookingDetail, String>(BookingDetailController.new);

/// `GET /bookings/:id/events`.
final bookingEventsProvider = FutureProvider.autoDispose.family<List<BookingEvent>, String>((ref, bookingId) async {
  return switch (await ref.watch(bookingRepositoryProvider).events(bookingId)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});

/// `GET /bookings/:id/cancellation`: computed now, never cached.
final cancellationEstimateProvider =
    FutureProvider.autoDispose.family<CancellationEstimate, String>((ref, bookingId) async {
  return switch (await ref.watch(bookingRepositoryProvider).cancellationEstimate(bookingId)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
