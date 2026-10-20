import 'dart:io';

import 'package:image_picker/image_picker.dart';
import 'package:path_provider/path_provider.dart';

enum CaptureSource { camera, gallery }

/// Takes or picks photos and keeps them until they are uploaded.
abstract interface class PhotoCapture {
  /// Path of the saved photo, or null when the user cancels.
  Future<String?> capture(CaptureSource source, {bool selfie = false});

  /// Several gallery photos at once (at most [limit]); empty when cancelled.
  Future<List<String>> captureMany({required int limit});

  Future<void> delete(String path);
}

/// The picker's temporary files can be purged by the OS: photos are copied to
/// the app support folder (never the shared Documents folder) so a draft
/// survives a crash or a restart.
class ImagePickerPhotoCapture implements PhotoCapture {
  ImagePickerPhotoCapture({
    required this.folder,
    required this.prefix,
    ImagePicker? picker,
    Future<Directory> Function()? directory,
  }) : _picker = picker ?? ImagePicker(),
       _directory = directory ?? getApplicationSupportDirectory;

  /// First pass on the device; the upload compression does the rest.
  static const _maxDimension = 2400.0;
  static const _quality = 90;

  final String folder;
  final String prefix;
  final ImagePicker _picker;
  final Future<Directory> Function() _directory;
  var _sequence = 0;

  @override
  Future<String?> capture(CaptureSource source, {bool selfie = false}) async {
    final picked = await _picker.pickImage(
      source: source == CaptureSource.camera
          ? ImageSource.camera
          : ImageSource.gallery,
      maxWidth: _maxDimension,
      maxHeight: _maxDimension,
      imageQuality: _quality,
      preferredCameraDevice: selfie ? CameraDevice.front : CameraDevice.rear,
    );
    return picked == null ? null : _keep(picked);
  }

  @override
  Future<List<String>> captureMany({required int limit}) async {
    if (limit <= 1) {
      final single = await capture(CaptureSource.gallery);
      return [?single];
    }
    final picked = await _picker.pickMultiImage(
      maxWidth: _maxDimension,
      maxHeight: _maxDimension,
      imageQuality: _quality,
      limit: limit,
    );
    return [for (final file in picked.take(limit)) await _keep(file)];
  }

  @override
  Future<void> delete(String path) async {
    final file = File(path);
    if (await file.exists()) await file.delete();
  }

  Future<String> _keep(XFile picked) async {
    final target = Directory('${(await _directory()).path}/$folder');
    await target.create(recursive: true);
    final stamp = DateTime.now().microsecondsSinceEpoch;
    final path =
        '${target.path}/${prefix}_${stamp}_${_sequence++}${_extension(picked.path)}';
    await picked.saveTo(path);
    return path;
  }

  static String _extension(String path) {
    final name = path.split(Platform.pathSeparator).last;
    final dot = name.lastIndexOf('.');
    return dot <= 0 ? '.jpg' : name.substring(dot).toLowerCase();
  }
}
