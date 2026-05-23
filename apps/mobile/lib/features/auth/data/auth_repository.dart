import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';
import '../../../core/storage/secure_storage.dart';

class AuthRepository {
  final DioClient _dio;
  final SecureStorage _storage;
  AuthRepository(this._dio, this._storage);

  Future<int> requestOtp(String phone) async {
    final res = await _dio.raw.post(ApiEndpoints.requestOtp, data: {'phone': phone});
    return (res.data['expiresIn'] as num).toInt();
  }

  Future<({String userId, String? firstName, String kycStatus, bool profileComplete})> verifyOtp(String phone, String code) async {
    final res = await _dio.raw.post(ApiEndpoints.verifyOtp, data: {'phone': phone, 'code': code});
    await _storage.saveTokens(
      access: res.data['accessToken'] as String,
      refresh: res.data['refreshToken'] as String,
    );
    final user = res.data['user'] as Map<String, dynamic>;
    final firstName = user['firstName'] as String?;
    return (
      userId: user['id'] as String,
      firstName: firstName,
      kycStatus: (user['kycStatus'] as String?) ?? 'pending',
      profileComplete: firstName != null && firstName.isNotEmpty,
    );
  }
}

final authRepositoryProvider = Provider((ref) => AuthRepository(
  ref.watch(dioClientProvider),
  ref.watch(secureStorageProvider),
),);
