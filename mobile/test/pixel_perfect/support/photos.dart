import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

final _decoded = <String, ui.Image>{};

/// Decodes the photos of the Figma frames. To call in real time (`runAsync`)
/// before pumping: a file read started under the fake clock never ends.
Future<void> loadPhotos() async {
  if (_decoded.isNotEmpty) return;
  for (final file in Directory('test/pixel_perfect/photos').listSync().whereType<File>()) {
    final codec = await ui.instantiateImageCodec(await file.readAsBytes());
    _decoded[file.uri.pathSegments.last.split('.').first] = (await codec.getNextFrame()).image;
  }
}

/// A photo by file name, where the app expects a URL.
ImageProvider photoFromFile(String name) => _DecodedPhoto(name);

@immutable
class _DecodedPhoto extends ImageProvider<_DecodedPhoto> {
  const _DecodedPhoto(this.name);

  final String name;

  @override
  Future<_DecodedPhoto> obtainKey(ImageConfiguration configuration) => SynchronousFuture(this);

  @override
  ImageStreamCompleter loadImage(_DecodedPhoto key, ImageDecoderCallback decode) =>
      OneFrameImageStreamCompleter(SynchronousFuture(ImageInfo(image: _decoded[name]!.clone())));

  @override
  bool operator ==(Object other) => other is _DecodedPhoto && other.name == name;

  @override
  int get hashCode => name.hashCode;
}
