import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';

class ProfileRepository {
  final DioClient _dio;
  ProfileRepository(this._dio);

  Future<void> updateProfile({String? firstName, String? lastName, String? city, String? role}) async {
    await _dio.raw.patch(ApiEndpoints.me, data: {
      if (firstName != null) 'firstName': firstName,
      if (lastName != null) 'lastName': lastName,
      if (city != null) 'city': city,
      if (role != null) 'role': role,
    },);
  }
}

final profileRepositoryProvider = Provider(
  (ref) => ProfileRepository(ref.watch(dioClientProvider)),
);
