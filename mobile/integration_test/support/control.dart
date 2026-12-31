import 'dart:io';

import 'package:dio/dio.dart';

/// Client of the device-test control server (`pnpm device:server` in `api/`):
/// what the app cannot do itself, read an OTP, set up the other actors,
/// move the API clock.
class E2eControl {
  E2eControl() : _http = Dio(BaseOptions(baseUrl: 'http://$hostLoopback:3100'));

  final Dio _http;

  /// The Mac seen from the device: the Android emulator reaches it through
  /// 10.0.2.2, the iOS simulator shares its network. 127.0.0.1, never
  /// `localhost`: it may resolve to ::1, where `pnpm start:dev` can listen.
  static String get hostLoopback => Platform.isAndroid ? '10.0.2.2' : '127.0.0.1';

  static String get apiBaseUrl => 'http://$hostLoopback:3000';

  Future<void> reset() => _http.post<void>('/reset');

  /// Waits for the code: the first request to a cold API can take seconds.
  Future<String> otpFor(String destination) async {
    final deadline = DateTime.now().add(const Duration(seconds: 20));
    while (true) {
      try {
        final response = await _http.get<Map<String, dynamic>>('/otp/${Uri.encodeComponent(destination)}');
        return response.data!['code'] as String;
      } on DioException catch (error) {
        if (error.response?.statusCode != 404 || DateTime.now().isAfter(deadline)) rethrow;
        await Future<void>.delayed(const Duration(milliseconds: 300));
      }
    }
  }

  Future<E2eAccount> admin() async => E2eAccount.fromJson((await _http.post<Map<String, dynamic>>('/fixtures/admin')).data!);

  /// Registered driver, KYC not started.
  Future<E2eAccount> driver() async => E2eAccount.fromJson((await _http.post<Map<String, dynamic>>('/fixtures/driver')).data!);

  /// Registered owner, KYC not started.
  Future<E2eAccount> owner() async => E2eAccount.fromJson((await _http.post<Map<String, dynamic>>('/fixtures/owner')).data!);

  /// Owner, renter (both KYC verified) and a published vehicle.
  Future<E2eParties> marketplace() async => E2eParties.fromJson((await _http.post<Map<String, dynamic>>('/fixtures/marketplace')).data!);

  /// [stage]: requested, accepted, confirmed, started or returned. The rental
  /// starts in 2 h, so the departure inspection is open.
  Future<E2eParties> booking(String stage) async =>
      E2eParties.fromJson((await _http.post<Map<String, dynamic>>('/fixtures/booking', data: {'stage': stage})).data!);

  Future<void> approveKyc(String userId) => _http.post<void>('/admin/kyc/approve', data: {'userId': userId});

  /// The Mobile Money operator confirms the pending payment of [bookingId].
  Future<void> confirmPayment(String bookingId) => _http.post<void>('/admin/payments/succeed', data: {'bookingId': bookingId});

  /// The operator confirms the last wallet top-up of [userId].
  Future<void> confirmTopUp(String userId) => _http.post<void>('/admin/wallet/top-up/succeed', data: {'userId': userId});

  /// Push devices the API registered for [userId]: `{platform, token}`.
  Future<List<Map<String, dynamic>>> pushDevices(String userId) async =>
      [for (final device in (await _http.get<List<dynamic>>('/push-devices/$userId')).data!) device as Map<String, dynamic>];

  /// Grants the notification permission (a system dialog a Flutter test
  /// cannot tap) and turns off the emulator's stylus handwriting, which
  /// otherwise replaces the keyboard in text fields.
  Future<void> prepareAndroid() => _http.post<void>('/android/prepare');

  /// A real touchscreen tap from the system, at physical pixels [x], [y].
  Future<void> androidTap(double x, double y) => _http.post<void>('/android/tap', data: {'x': x, 'y': y});

  Future<void> advanceClock({required int hours}) => _http.post<void>('/clock/advance', data: {'hours': hours});
}

class E2eAccount {
  E2eAccount.fromJson(Map<String, dynamic> json)
      : id = json['id'] as String,
        phone = json['phone'] as String,
        email = json['email'] as String,
        password = json['password'] as String;

  final String id;
  final String phone;
  final String email;
  final String password;

  /// National number as typed in the phone field (`+229` is the default country).
  String get localPhone => phone.substring(4);
}

class E2eParties {
  E2eParties.fromJson(Map<String, dynamic> json)
      : owner = E2eAccount.fromJson(json['owner'] as Map<String, dynamic>),
        renter = E2eAccount.fromJson(json['renter'] as Map<String, dynamic>),
        vehicleId = json['vehicleId'] as String,
        bookingId = json['bookingId'] as String?;

  final E2eAccount owner;
  final E2eAccount renter;
  final String vehicleId;
  final String? bookingId;
}
