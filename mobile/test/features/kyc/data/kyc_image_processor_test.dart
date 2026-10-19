import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:image/image.dart' as img;
import 'package:wayicar/features/kyc/data/kyc_image_processor.dart';

/// Random pixels compress badly: the worst case for a 3G upload.
Uint8List _noisyPng(int width, int height) {
  final random = Random(7);
  final image = img.Image(width: width, height: height);
  for (final pixel in image) {
    pixel
      ..r = random.nextInt(256)
      ..g = random.nextInt(256)
      ..b = random.nextInt(256);
  }
  return img.encodePng(image);
}

void main() {
  test('shrinks a large photo under the size and dimension limits as JPEG', () {
    final source = _noisyPng(1800, 900);

    final result = compressForUpload(source, maxBytes: 200 * 1024, maxDimension: 800)!;

    expect(result.length, lessThanOrEqualTo(200 * 1024));
    final decoded = img.decodeJpg(result)!;
    expect(decoded.width, lessThanOrEqualTo(800));
    expect(decoded.height, lessThanOrEqualTo(800));
    expect(decoded.width / decoded.height, closeTo(2, 0.01));
  });

  test('keeps a small photo at its size', () {
    final source = img.encodePng(img.Image(width: 300, height: 200));

    final decoded = img.decodeJpg(compressForUpload(source)!)!;

    expect(decoded.width, 300);
    expect(decoded.height, 200);
  });

  test('returns null for a file that is not an image', () {
    expect(compressForUpload(Uint8List.fromList('pas une image'.codeUnits)), isNull);
  });

  test('prepare reads, compresses and names the file as JPEG', () async {
    final dir = await Directory.systemTemp.createTemp('kyc_image');
    addTearDown(() => dir.delete(recursive: true));
    final file = File('${dir.path}/recto.png')..writeAsBytesSync(img.encodePng(img.Image(width: 40, height: 20)));

    final upload = (await const CompressingImageProcessor().prepare(file.path))!;

    expect(upload.fileName, 'recto.jpg');
    expect(upload.mediaType, 'image/jpeg');
    expect(img.decodeJpg(upload.bytes)!.width, 40);
  });

  test('prepare returns null when the photo is gone', () async {
    expect(await const CompressingImageProcessor().prepare('/nowhere/recto.jpg'), isNull);
  });
}
