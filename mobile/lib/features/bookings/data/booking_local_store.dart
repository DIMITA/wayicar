import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_ce/hive.dart';

import '../domain/booking.dart';

/// A copy kept for offline reading, with the time it was fetched.
@immutable
class Cached<T> {
  const Cached(this.value, this.savedAt);

  final T value;
  final DateTime savedAt;
}

/// Offline copies of « Mes réservations » (first page of each filter) and of
/// the bookings opened. Keys carry the user id: a shared phone never mixes
/// two accounts. Nothing is queued here: actions need the network.
abstract interface class BookingLocalStore {
  Cached<List<BookingSummary>>? readList(String userId, String filterKey);

  Future<void> writeList(String userId, String filterKey, List<BookingSummary> items, DateTime savedAt);

  Cached<Booking>? readBooking(String userId, String bookingId);

  Future<void> writeBooking(String userId, Booking booking, DateTime savedAt);
}

class HiveBookingLocalStore implements BookingLocalStore {
  HiveBookingLocalStore(this._box);

  static const boxName = 'bookings';

  final Box<String> _box;

  @override
  Cached<List<BookingSummary>>? readList(String userId, String filterKey) => _read(
        'list:$userId:$filterKey',
        (value) => value is List
            ? value.whereType<Map<String, dynamic>>().map(BookingSummary.fromJson).toList()
            : null,
      );

  @override
  Future<void> writeList(String userId, String filterKey, List<BookingSummary> items, DateTime savedAt) =>
      _write('list:$userId:$filterKey', [for (final item in items) item.raw], savedAt);

  @override
  Cached<Booking>? readBooking(String userId, String bookingId) => _read(
        'booking:$userId:$bookingId',
        (value) => value is Map<String, dynamic> ? Booking.fromJson(value) : null,
      );

  @override
  Future<void> writeBooking(String userId, Booking booking, DateTime savedAt) =>
      _write('booking:$userId:${booking.id}', booking.raw, savedAt);

  Future<void> _write(String key, Object value, DateTime savedAt) =>
      _box.put(key, jsonEncode({'savedAt': savedAt.toUtc().toIso8601String(), 'value': value}));

  Cached<T>? _read<T>(String key, T? Function(Object? value) parse) {
    final raw = _box.get(key);
    if (raw == null) return null;
    try {
      final json = jsonDecode(raw);
      if (json is! Map<String, dynamic>) return null;
      final savedAt = DateTime.tryParse(json['savedAt']?.toString() ?? '');
      final value = parse(json['value']);
      return savedAt == null || value == null ? null : Cached(value, savedAt);
    } on FormatException {
      return null;
    } on TypeError {
      // A copy written by an older version of the app: ignored, not fatal.
      return null;
    }
  }
}

/// Overridden in `main` once the Hive box is open.
final bookingLocalStoreProvider = Provider<BookingLocalStore>(
  (ref) => throw UnimplementedError('bookingLocalStoreProvider must be overridden'),
);
