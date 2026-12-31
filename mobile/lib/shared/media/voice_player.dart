import 'dart:io';
import 'dart:typed_data';

import 'package:audioplayers/audioplayers.dart';
import 'package:path_provider/path_provider.dart';

abstract interface class VoicePlayer {
  /// Completes when the sound ends or is stopped.
  Future<void> play(Uint8List bytes);
  Future<void> stop();
  Future<void> dispose();
}

class DeviceVoicePlayer implements VoicePlayer {
  final _player = AudioPlayer();

  /// iOS recognises the sound by the extension of a file.
  @override
  Future<void> play(Uint8List bytes) async {
    final file = File('${(await getTemporaryDirectory()).path}/ecoute_${DateTime.now().microsecondsSinceEpoch}.m4a');
    try {
      await file.writeAsBytes(bytes);
      final ended = _player.onPlayerStateChanged.firstWhere(
        (state) => state != PlayerState.playing,
        orElse: () => PlayerState.stopped,
      );
      await _player.play(DeviceFileSource(file.path, mimeType: 'audio/mp4'));
      await ended;
    } finally {
      if (await file.exists()) await file.delete();
    }
  }

  @override
  Future<void> stop() => _player.stop();

  @override
  Future<void> dispose() => _player.dispose();
}
