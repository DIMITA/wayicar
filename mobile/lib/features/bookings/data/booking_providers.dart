import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../domain/booking_repository.dart';
import 'api_booking_repository.dart';

final bookingRepositoryProvider = Provider<BookingRepository>(
  (ref) => ApiBookingRepository(dio: ref.watch(dioProvider)),
);
