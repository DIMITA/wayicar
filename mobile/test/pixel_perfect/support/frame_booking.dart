import '../../features/bookings/booking_fixtures.dart';

/// The rental shown by the booking frames.
const frameStart = '2026-10-24T08:00:00.000Z';
const frameEnd = '2026-10-27T17:00:00.000Z';

/// The price of the frames. « Assurance tous risques » does not exist in the
/// API: the options line takes its place.
final framePrice = {
  ...priceJson(rental: 105000, deposit: 0),
  'optionsAmount': 9000,
  'serviceFeeAmount': 5250,
  'totalAmount': 119250,
  'lines': [
    {'kind': 'RENTAL', 'amount': 105000},
    {'kind': 'SERVICE_FEE', 'amount': 5250},
    {'kind': 'OPTIONS', 'amount': 9000},
  ],
};

Map<String, dynamic> frameBooking({
  required String status,
  String? responseDeadline,
  String? paymentDeadline,
  List<Map<String, dynamic>> payments = const [],
}) {
  final json = bookingJson(
    status: status,
    responseDeadline: responseDeadline,
    paymentDeadline: paymentDeadline,
    payments: payments,
  );
  return {
    ...json,
    'vehicle': {
      ...json['vehicle'] as Map<String, dynamic>,
      'model': 'RAV4',
      'mainPhotoUrl': 'rav4',
    },
    'owner': {'id': 'u2', 'firstName': 'Sènan'},
    'startAt': frameStart,
    'endAt': frameEnd,
    'days': 3,
    'price': framePrice,
  };
}
