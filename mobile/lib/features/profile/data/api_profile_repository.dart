import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../../../core/utils/photo_file_validator.dart';
import '../../../shared/data/user_cache.dart';
import '../../../shared/models/app_user.dart';
import '../domain/profile_repository.dart';
import '../domain/profile_update.dart';

class ApiProfileRepository implements ProfileRepository {
  ApiProfileRepository({required this._dio, required this._cache});

  final Dio _dio;
  final UserCache _cache;

  @override
  AppUser? cachedUser() => _cache.read();

  @override
  Future<Result<AppUser>> fetchMe() => _userCall(() => _dio.get('/me'));

  @override
  Future<Result<AppUser>> updateMe(ProfileUpdate update) =>
      _userCall(() => _dio.patch('/me', data: update.toJson()));

  @override
  Future<Result<AppUser>> uploadPhoto({required Uint8List bytes, required String fileName}) =>
      _userCall(() => _dio.post(
            '/me/photo',
            data: FormData.fromMap({
              'file': MultipartFile.fromBytes(
                bytes,
                filename: fileName,
                contentType: DioMediaType.parse(photoMediaType(fileName) ?? 'image/jpeg'),
              ),
            }),
          ));

  @override
  Future<Result<AppUser>> addRole(UserRole role) =>
      _userCall(() => _dio.post('/me/roles', data: {'role': role.apiName}));

  @override
  Future<Result<void>> requestEmailChange(String email) =>
      guardApi(() => _dio.put<void>('/me/email', data: {'email': email}));

  @override
  Future<Result<void>> sendEmailVerification() =>
      guardApi(() => _dio.post<void>('/me/email/verification'));

  @override
  Future<Result<AppUser>> confirmEmail(String code) =>
      _userCall(() => _dio.post('/me/email/verification/confirm', data: {'code': code}));

  Future<Result<AppUser>> _userCall(Future<Response<dynamic>> Function() call) =>
      guardApi(() async {
        final response = await call();
        final user = AppUser.fromJson(response.data as Map<String, dynamic>);
        await _cache.write(user);
        return user;
      });
}
