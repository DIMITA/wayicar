import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/idempotency.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/media/voice_recorder.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../data/messaging_data_providers.dart';
import '../chat_controller.dart';

/// Just under the two minutes the API accepts by default.
const _longest = Duration(seconds: 115);
const _shortest = Duration(seconds: 1);

/// Takes the place of the text field while recording. Not drawn in Figma: only
/// the microphone button is.
class VoiceBar extends ConsumerStatefulWidget {
  const VoiceBar({super.key, required this.bookingId, required this.onClosed});

  final String bookingId;
  final VoidCallback onClosed;

  @override
  ConsumerState<VoiceBar> createState() => _VoiceBarState();
}

class _VoiceBarState extends ConsumerState<VoiceBar> {
  late final VoiceRecorder _recorder = ref.read(voiceRecorderProvider);

  /// The same for each attempt: the message is never posted twice.
  final _key = newIdempotencyKey();
  Timer? _ticker;
  Duration _elapsed = Duration.zero;
  VoiceRecording? _recording;
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    unawaited(_start());
  }

  @override
  void dispose() {
    final isRecording = _ticker?.isActive ?? false;
    _ticker?.cancel();
    if (isRecording) unawaited(_recorder.cancel());
    super.dispose();
  }

  Future<void> _start() async {
    final bool started;
    try {
      started = await _recorder.start();
    } on PlatformException {
      return _giveUp('Le micro ne répond pas. Réessayez.');
    }
    if (!mounted) return unawaited(_recorder.cancel());
    if (!started) return _giveUp('Autorisez l’accès au micro dans les réglages du téléphone.');
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      setState(() => _elapsed += const Duration(seconds: 1));
      if (_elapsed >= _longest) unawaited(_stop());
    });
  }

  void _giveUp(String message) {
    if (!mounted) return;
    showMessage(context, message);
    widget.onClosed();
  }

  Future<void> _stop() async {
    _ticker?.cancel();
    final recording = await _recorder.stop();
    if (!mounted) return;
    setState(() => _recording = recording);
    if (recording == null || recording.duration < _shortest) _giveUp('Message trop court.');
  }

  Future<void> _send() async {
    setState(() => _sending = true);
    if (_recording == null) await _stop();
    final recording = _recording;
    if (!mounted || recording == null || recording.duration < _shortest) return;
    final failure =
        await ref.read(chatProvider(widget.bookingId).notifier).sendVoice(recording, idempotencyKey: _key);
    if (!mounted) return;
    if (failure == null) return widget.onClosed();
    setState(() => _sending = false);
    showMessage(context, failure.message);
  }

  Future<void> _discard() async {
    final isRecording = _ticker?.isActive ?? false;
    _ticker?.cancel();
    if (isRecording) await _recorder.cancel();
    if (mounted) widget.onClosed();
  }

  @override
  Widget build(BuildContext context) {
    final label = _sending ? 'Envoi…' : (_recording == null ? 'Enregistrement' : 'Prêt à envoyer');
    return Row(
      children: [
        TextButton(onPressed: _sending ? null : _discard, child: const Text('Annuler')),
        AppSpacing.gap8,
        Expanded(
          child: Semantics(
            liveRegion: true,
            child: Text(
              '$label · ${formatDuration(_elapsed)}',
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: context.textStyles.bodyMedium,
            ),
          ),
        ),
        AppSpacing.gap8,
        IconButton.filled(
          tooltip: 'Envoyer le message vocal',
          constraints: const BoxConstraints.tightFor(
            width: AppSizes.minTouchTarget,
            height: AppSizes.minTouchTarget,
          ),
          onPressed: _sending ? null : _send,
          icon: AppIcon(AppIcons.chevronRight, color: context.colors.onPrimary),
        ),
      ],
    );
  }
}
