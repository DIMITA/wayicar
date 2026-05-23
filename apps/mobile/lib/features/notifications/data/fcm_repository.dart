import 'dart:io' show Platform;
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';

class FcmRepository {
  final DioClient _dio;
  FcmRepository(this._dio);

  Future<String?> getToken() async {
    final fm = FirebaseMessaging.instance;
    if (Platform.isIOS) {
      await fm.requestPermission(alert: true, badge: true, sound: true);
    }
    return fm.getToken();
  }

  Future<void> registerWithBackend(String fcmToken) async {
    final platform = Platform.isAndroid ? 'android' : 'ios';
    await _dio.raw.post(ApiEndpoints.deviceToken, data: {'fcmToken': fcmToken, 'platform': platform});
  }
}

final fcmRepositoryProvider = Provider((ref) => FcmRepository(ref.watch(dioClientProvider)));
