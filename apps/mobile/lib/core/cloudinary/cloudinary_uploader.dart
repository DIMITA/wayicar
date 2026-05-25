import 'package:dio/dio.dart';

class CloudinaryUploader {
  final Dio _dio = Dio();

  Future<String> upload({
    required String filePath,
    required String cloudName,
    required String apiKey,
    required String folder,
    required String publicId,
    required int timestamp,
    required String signature,
  }) async {
    final form = FormData.fromMap({
      'file': await MultipartFile.fromFile(filePath),
      'api_key': apiKey,
      'folder': folder,
      'public_id': publicId,
      'timestamp': timestamp,
      'signature': signature,
    });
    final res = await _dio.post(
      'https://api.cloudinary.com/v1_1/$cloudName/image/upload',
      data: form,
    );
    return res.data['secure_url'] as String;
  }
}
