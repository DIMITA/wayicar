import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/messaging_data_providers.dart';
import 'chat_controller.dart';

/// Id of the voice message being played: one at a time.
class VoicePlayback extends Notifier<String?> {
  @override
  String? build() => null;

  /// False when the sound could not be loaded or read.
  Future<bool> toggle(String bookingId, String messageId) async {
    final player = ref.read(voicePlayerProvider);
    final wasPlaying = state == messageId;
    if (state != null) await player.stop();
    if (!ref.mounted) return true;
    state = wasPlaying ? null : messageId;
    if (wasPlaying) return true;
    try {
      final bytes = await ref.read(chatAttachmentProvider((bookingId, messageId)).future);
      if (!ref.mounted || state != messageId) return true;
      await player.play(bytes);
      return true;
    } on PlatformException {
      return false;
    } on Exception {
      return false;
    } finally {
      if (ref.mounted && state == messageId) state = null;
    }
  }
}

final voicePlaybackProvider = NotifierProvider.autoDispose<VoicePlayback, String?>(VoicePlayback.new);
