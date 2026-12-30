import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

enum PhotoSource { camera, gallery }

class PickedPhoto {
  const PickedPhoto({required this.bytes, required this.fileName});

  final Uint8List bytes;
  final String fileName;
}

abstract interface class PhotoPicker {
  /// Null when the user cancels.
  Future<PickedPhoto?> pick(PhotoSource source);
}

/// Resizes on the device so uploads stay light on 3G.
class ImagePickerPhotoPicker implements PhotoPicker {
  ImagePickerPhotoPicker({ImagePicker? picker, this.device = CameraDevice.front}) : _picker = picker ?? ImagePicker();

  static const _maxDimension = 1600.0;
  static const _jpegQuality = 85;

  final CameraDevice device;
  final ImagePicker _picker;

  @override
  Future<PickedPhoto?> pick(PhotoSource source) async {
    final file = await _picker.pickImage(
      source: source == PhotoSource.camera ? ImageSource.camera : ImageSource.gallery,
      maxWidth: _maxDimension,
      maxHeight: _maxDimension,
      imageQuality: _jpegQuality,
      preferredCameraDevice: device,
    );
    if (file == null) return null;
    return PickedPhoto(bytes: await file.readAsBytes(), fileName: file.name);
  }
}

final photoPickerProvider = Provider<PhotoPicker>((ref) => ImagePickerPhotoPicker());

/// Photos of a scene or a vehicle rather than of a person.
final scenePhotoPickerProvider = Provider<PhotoPicker>((ref) => ImagePickerPhotoPicker(device: CameraDevice.rear));
