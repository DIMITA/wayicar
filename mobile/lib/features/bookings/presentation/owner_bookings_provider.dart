import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/booking_providers.dart';
import '../domain/booking.dart';
import '../domain/booking_codes.dart';

@immutable
class OwnerBookings {
  const OwnerBookings(this.items, {required this.isComplete});

  final List<BookingSummary> items;

  /// False when the history was too long to be read back to the first month:
  /// totals computed from it would be wrong.
  final bool isComplete;

  BookingSummary? byId(String id) {
    for (final booking in items) {
      if (booking.id == id) return booking;
    }
    return null;
  }
}

const _pageSize = 50;
const _maxPages = 6;

/// Months read back: the chart of the dashboard, plus rentals that started
/// the month before.
const _historyMonths = 7;

/// The bookings received by the owner, latest start first: names of the
/// payouts, requests and revenue of the dashboard. The API has no aggregate
/// yet (MFC-12).
final ownerBookingsProvider = FutureProvider.autoDispose<OwnerBookings>((ref) async {
  ref.watch(currentUserIdProvider);
  final now = ref.read(clockProvider)();
  final since = DateTime.utc(now.year, now.month - _historyMonths);
  final repository = ref.watch(bookingRepositoryProvider);
  final items = <BookingSummary>[];
  for (var page = 1; page <= _maxPages; page++) {
    switch (await repository.list(role: BookingRole.owner, page: page, pageSize: _pageSize)) {
      case Success(:final value):
        items.addAll(value.items);
        if (!value.hasMore || value.items.isEmpty || value.items.last.startAt.isBefore(since)) {
          return OwnerBookings(items, isComplete: true);
        }
      case Failure(:final failure):
        throw failure;
    }
  }
  return OwnerBookings(items, isComplete: false);
});
