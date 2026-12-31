import 'dart:io';
import 'dart:typed_data';

import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

class VoiceRecording {
  const VoiceRecording(this.bytes, this.duration);

  final Uint8List bytes;
  final Duration duration;
}

abstract interface class VoiceRecorder {
  /// False when the microphone is refused.
  Future<bool> start();

  /// Null when nothing was recorded.
  Future<VoiceRecording?> stop();

  Future<void> cancel();
}

/// AAC in an MP4 container, the only sound the API accepts. 32 kbit/s keeps two
/// minutes under 500 KB on a 3G network.
class DeviceVoiceRecorder implements VoiceRecorder {
  static const _config = RecordConfig(bitRate: 32000, sampleRate: 22050, numChannels: 1);

  final _recorder = AudioRecorder();
  final _elapsed = Stopwatch();

  @override
  Future<bool> start() async {
    if (!await _recorder.hasPermission()) return false;
    final folder = await getTemporaryDirectory();
    final path = '${folder.path}/vocal_${DateTime.now().microsecondsSinceEpoch}.m4a';
    await _recorder.start(_config, path: path);
    _elapsed
      ..reset()
      ..start();
    return true;
  }

  @override
  Future<VoiceRecording?> stop() async {
    _elapsed.stop();
    final path = await _recorder.stop();
    if (path == null) return null;
    final file = File(path);
    if (!await file.exists()) return null;
    final bytes = await file.readAsBytes();
    await file.delete();
    return bytes.isEmpty ? null : VoiceRecording(bytes, _elapsed.elapsed);
  }

  @override
  Future<void> cancel() async {
    _elapsed.stop();
    await _recorder.cancel();
  }
}
