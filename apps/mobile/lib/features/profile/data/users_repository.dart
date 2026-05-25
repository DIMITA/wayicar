import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/providers.dart';
import '../domain/user_me.dart';

class CloudinarySignature {
  final String cloudName;
  final String apiKey;
  final String folder;
  final String publicId;
  final int timestamp;
  final String signature;
  const CloudinarySignature({
    required this.cloudName,
    required this.apiKey,
    required this.folder,
    required this.publicId,
    required this.timestamp,
    required this.signature,
  });
  factory CloudinarySignature.fromJson(Map<String, dynamic> j) => CloudinarySignature(
    cloudName: j['cloudName'] as String,
    apiKey: j['apiKey'] as String,
    folder: j['folder'] as String,
    publicId: j['publicId'] as String,
    timestamp: j['timestamp'] as int,
    signature: j['signature'] as String,
  );
}

class UsersRepository {
  final DioClient _dio;
  UsersRepository(this._dio);

  Future<UserMe> getMe() async {
    final res = await _dio.raw.get<Map<String, dynamic>>(ApiEndpoints.me);
    return UserMe.fromJson(res.data!);
  }

  Future<UserMe> updateProfile(Map<String, dynamic> patch) async {
    final res = await _dio.raw.patch<Map<String, dynamic>>(ApiEndpoints.me, data: patch);
    return UserMe.fromJson(res.data!);
  }

  Future<CloudinarySignature> signPhotoUpload(String publicId) async {
    final res = await _dio.raw.post<Map<String, dynamic>>(
      '/users/me/photo/upload-signature',
      data: {'publicId': publicId},
    );
    return CloudinarySignature.fromJson(res.data!);
  }
}

final usersRepositoryProvider = Provider<UsersRepository>(
  (ref) => UsersRepository(ref.watch(dioClientProvider)),
);
