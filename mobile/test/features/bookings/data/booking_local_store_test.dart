import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:wayicar/features/bookings/data/booking_local_store.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';

import '../booking_fixtures.dart';

void main() {
  late Directory dir;
  late Box<String> box;
  late HiveBookingLocalStore store;

  final savedAt = DateTime.utc(2026, 10, 20, 10, 15);

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('wayicar_booking_hive');
    Hive.init(dir.path);
    box = await Hive.openBox<String>(HiveBookingLocalStore.boxName);
    store = HiveBookingLocalStore(box);
  });

  tearDown(() async {
    await Hive.deleteFromDisk();
    await dir.delete(recursive: true);
  });

  test('is empty initially', () {
    expect(store.readList('u1', 'ALL:all'), isNull);
    expect(store.readBooking('u1', bookingId), isNull);
  });

  test('keeps a list per user and filter, with its date', () async {
    await store.writeList('u1', 'ALL:all', [BookingSummary.fromJson(bookingSummaryJson())], savedAt);

    final cached = store.readList('u1', 'ALL:all')!;
    expect(cached.value.single.status, BookingStatus.pendingOwner);
    expect(cached.savedAt, savedAt);
    expect(store.readList('u2', 'ALL:all'), isNull);
    expect(store.readList('u1', 'OWNER:toHandle'), isNull);
  });

  test('keeps a booking per user', () async {
    await store.writeBooking('u1', Booking.fromJson(bookingJson(status: 'CONFIRMED')), savedAt);

    final cached = store.readBooking('u1', bookingId)!;
    expect(cached.value.status, BookingStatus.confirmed);
    expect(cached.savedAt, savedAt);
    expect(store.readBooking('u2', bookingId), isNull);
  });

  test('a corrupted copy is ignored', () async {
    await box.put('booking:u1:$bookingId', '{oops');
    await box.put('list:u1:ALL:all', '{"savedAt":"2026-10-20T10:00:00Z","value":[{"id":1}]}');
    expect(store.readBooking('u1', bookingId), isNull);
    expect(store.readList('u1', 'ALL:all'), isNull);
  });
}
