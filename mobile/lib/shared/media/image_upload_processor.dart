import 'dart:io';
import 'dart:isolate';
import 'dart:typed_data';

import 'package:image/image.dart' as img;

import '../../core/network/multipart_uploader.dart';

const _qualities = [85, 72, 60, 48];
const _downscale = 0.75;
const _smallestSide = 320;

/// Decodes any supported image, applies its EXIF orientation, then re-encodes
/// it as JPEG, lowering quality and size until it fits [maxBytes].
/// Null when [bytes] is not an image.
Uint8List? compressForUpload(
  Uint8List bytes, {
  required int maxBytes,
  required int maxDimension,
}) {
  final decoded = img.decodeImage(bytes);
  if (decoded == null) return null;
  var image = _fit(img.bakeOrientation(decoded), maxDimension);
  while (true) {
    for (final quality in _qualities) {
      final encoded = img.encodeJpg(image, quality: quality);
      if (encoded.length <= maxBytes) return encoded;
    }
    final longest = image.width > image.height ? image.width : image.height;
    if (longest <= _smallestSide) return img.encodeJpg(image, quality: _qualities.last);
    image = _fit(image, (longest * _downscale).round());
  }
}

img.Image _fit(img.Image image, int maxDimension) {
  if (image.width <= maxDimension && image.height <= maxDimension) return image;
  return image.width >= image.height
      ? img.copyResize(
          image,
          width: maxDimension,
          interpolation: img.Interpolation.average,
        )
      : img.copyResize(
          image,
          height: maxDimension,
          interpolation: img.Interpolation.average,
        );
}

/// Turns a photo saved on the device into an [UploadFile].
abstract interface class ImageUploadProcessor {
  /// Null when the file is missing or is not an image.
  Future<UploadFile?> prepare(String path);
}

/// Compresses off the UI isolate: mid-range phones stay responsive.
class CompressingImageProcessor implements ImageUploadProcessor {
  const CompressingImageProcessor({
    required this.maxBytes,
    required this.maxDimension,
  });

  final int maxBytes;
  final int maxDimension;

  @override
  Future<UploadFile?> prepare(String path) async {
    final file = File(path);
    if (!await file.exists()) return null;
    final bytes = await file.readAsBytes();
    final limit = maxBytes;
    final dimension = maxDimension;
    final compressed = await Isolate.run(
      () => compressForUpload(bytes, maxBytes: limit, maxDimension: dimension),
    );
    if (compressed == null) return null;
    return UploadFile(
      bytes: compressed,
      fileName: '${_baseName(path)}.jpg',
      mediaType: 'image/jpeg',
    );
  }

  static String _baseName(String path) {
    final name = path.split(Platform.pathSeparator).last;
    final dot = name.lastIndexOf('.');
    return dot <= 0 ? name : name.substring(0, dot);
  }
}
