import 'dart:io';
import 'dart:math';

import 'package:image/image.dart' as img;
import 'package:image_picker_platform_interface/image_picker_platform_interface.dart';

/// The OS camera and gallery cannot be driven from a Flutter test: they hand
/// back a generated photo instead. Everything after the picker is real
/// (copy, compression, upload).
class FakeCamera extends ImagePickerPlatform {
  /// Photos returned by one multi-selection in the gallery.
  static const galleryBatch = 6;

  var _sequence = 0;

  static void install() => ImagePickerPlatform.instance = FakeCamera();

  @override
  Future<XFile?> getImageFromSource({required ImageSource source, ImagePickerOptions options = const ImagePickerOptions()}) async =>
      _photo();

  @override
  Future<List<XFile>> getMultiImageWithOptions({MultiImagePickerOptions options = const MultiImagePickerOptions()}) async =>
      [for (var i = 0; i < min(options.limit ?? galleryBatch, galleryBatch); i++) await _photo()];

  Future<XFile> _photo() async {
    _sequence += 1;
    final image = img.Image(width: 1200, height: 900);
    for (final pixel in image) {
      pixel
        ..r = (pixel.x * 7 + _sequence * 40) % 256
        ..g = (pixel.y * 5) % 256
        ..b = (pixel.x + pixel.y) % 256;
    }
    final file = File('${Directory.systemTemp.path}/fake_camera_$_sequence.jpg');
    await file.writeAsBytes(img.encodeJpg(image, quality: 85));
    return XFile(file.path, mimeType: 'image/jpeg');
  }
}
