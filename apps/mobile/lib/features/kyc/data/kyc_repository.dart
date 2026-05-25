import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';
import '../../../core/cloudinary/cloudinary_uploader.dart';

class KycRepository {
  final DioClient _dio;
  final CloudinaryUploader _uploader = CloudinaryUploader();
  KycRepository(this._dio);

  Future<String> uploadSlot({
    required String slot,
    required String publicId,
    required String filePath,
  }) async {
    final sigRes = await _dio.raw.post(
      ApiEndpoints.kycSign,
      data: {'publicId': publicId, 'slot': slot},
    );
    final d = sigRes.data as Map<String, dynamic>;
    final url = await _uploader.upload(
      filePath: filePath,
      cloudName: d['cloudName'] as String,
      apiKey: d['apiKey'] as String,
      folder: d['folder'] as String,
      publicId: d['publicId'] as String,
      timestamp: (d['timestamp'] as num).toInt(),
      signature: d['signature'] as String,
    );
    return url;
  }

  Future<void> submit({
    required String docType,
    required String docFrontUrl,
    String? docBackUrl,
    required String selfieUrl,
  }) async {
    await _dio.raw.post(
      ApiEndpoints.kycSubmit,
      data: {
        'docType': docType,
        'docFrontUrl': docFrontUrl,
        if (docBackUrl != null) 'docBackUrl': docBackUrl,
        'selfieUrl': selfieUrl,
      },
    );
  }
}

final kycRepositoryProvider = Provider(
  (ref) => KycRepository(ref.watch(dioClientProvider)),
);

