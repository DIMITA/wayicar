import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../../search/data/search_providers.dart';
import '../../search/domain/search_period.dart';
import '../../vehicles/domain/vehicle_time.dart';
import '../data/booking_providers.dart';
import '../domain/booking.dart';

typedef ExtensionKey = ({String vehicleId, DateTime from, DateTime to});

/// Price of the added days at the current rate: an estimate, the API settles
/// the difference when the request is sent. Null when it cannot be told.
final extensionQuoteProvider = FutureProvider.autoDispose.family<BookingQuote?, ExtensionKey>((ref, key) async {
  final result = await ref
      .watch(bookingRepositoryProvider)
      .quote(vehicleId: key.vehicleId, startAt: key.from, endAt: key.to);
  return result is Success<BookingQuote> ? result.value : null;
});

/// First instant the vehicle is taken after [from]; null when it is free for
/// the whole search horizon. An error when the calendar cannot be read.
final nextBusyProvider =
    FutureProvider.autoDispose.family<DateTime?, ({String vehicleId, DateTime from})>((ref, key) async {
  final window = Period(key.from, key.from.add(const Duration(days: searchHorizonDays)));
  final result = await ref.watch(searchRepositoryProvider).availability(key.vehicleId, window);
  return switch (result) {
    Success(:final value) => nextBusyStart(value.unavailable, key.from),
    Failure(:final failure) => throw failure,
  };
});

/// The periods begun before [from] include the current rental itself.
DateTime? nextBusyStart(List<Period> periods, DateTime from) {
  final starts = [for (final period in periods) if (!period.startAt.isBefore(from)) period.startAt]..sort();
  return starts.firstOrNull;
}
