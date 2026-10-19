import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';

enum CaptureSource { camera, gallery }

/// Takes or picks a KYC photo and keeps it until it is uploaded.
abstract interface class KycPhotoCapture {
  /// Path of the saved photo, or null when the user cancels.
  Future<String?> capture(CaptureSource source, {bool selfie = false});

  Future<void> delete(String path);
}

/// The picker's temporary files can be purged by the OS: photos are copied to
/// the app documents so a draft survives a crash or a restart.
class ImagePickerKycPhotoCapture implements KycPhotoCapture {
  ImagePickerKycPhotoCapture({ImagePicker? picker, Future<Directory> Function()? directory})
      : _picker = picker ?? ImagePicker(),
        _directory = directory ?? getApplicationDocumentsDirectory;

  /// First pass on the device; the upload compression does the rest.
  static const _maxDimension = 2400.0;
  static const _quality = 90;

  final ImagePicker _picker;
  final Future<Directory> Function() _directory;

  @override
  Future<String?> capture(CaptureSource source, {bool selfie = false}) async {
    final picked = await _picker.pickImage(
      source: source == CaptureSource.camera ? ImageSource.camera : ImageSource.gallery,
      maxWidth: _maxDimension,
      maxHeight: _maxDimension,
      imageQuality: _quality,
      preferredCameraDevice: selfie ? CameraDevice.front : CameraDevice.rear,
    );
    if (picked == null) return null;
    final folder = Directory('${(await _directory()).path}/kyc_drafts');
    await folder.create(recursive: true);
    final target = '${folder.path}/kyc_${DateTime.now().microsecondsSinceEpoch}${_extension(picked.path)}';
    await picked.saveTo(target);
    return target;
  }

  @override
  Future<void> delete(String path) async {
    final file = File(path);
    if (await file.exists()) await file.delete();
  }

  static String _extension(String path) {
    final name = path.split(Platform.pathSeparator).last;
    final dot = name.lastIndexOf('.');
    return dot <= 0 ? '.jpg' : name.substring(dot).toLowerCase();
  }
}

final kycPhotoCaptureProvider = Provider<KycPhotoCapture>((ref) => ImagePickerKycPhotoCapture());
