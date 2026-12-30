import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

/// « Renvoyer le code dans 0:42 », then a resend link (Figma 04 « Renvoi »).
class ResendCountdown extends StatefulWidget {
  const ResendCountdown({super.key, required this.cooldown, required this.onResend, this.initialWait});

  final Duration cooldown;

  /// The first countdown, when shorter or longer than [cooldown] (a wait
  /// imposed by the API).
  final Duration? initialWait;

  /// Restarts the countdown once the future completes: from the wait it
  /// returns (`retryAfterSeconds` of a refused resend), else from [cooldown].
  final Future<Duration?> Function() onResend;

  @override
  State<ResendCountdown> createState() => _ResendCountdownState();
}

class _ResendCountdownState extends State<ResendCountdown> {
  Timer? _timer;
  late int _remaining;
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    _start(widget.initialWait ?? widget.cooldown);
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _start(Duration wait) {
    _remaining = wait.inSeconds;
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() => _remaining--);
      if (_remaining <= 0) timer.cancel();
    });
  }

  Future<void> _resend() async {
    setState(() => _sending = true);
    final wait = await widget.onResend();
    if (!mounted) return;
    setState(() {
      _sending = false;
      _start(wait ?? widget.cooldown);
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_remaining > 0) {
      final minutes = _remaining ~/ 60;
      final seconds = (_remaining % 60).toString().padLeft(2, '0');
      return Row(
        children: [
          AppIcon(AppIcons.clock, size: AppSizes.iconLine, color: context.tokens.textMuted),
          AppSpacing.gap8,
          Flexible(
            child: Text(
              'Renvoyer le code dans $minutes:$seconds',
              style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
            ),
          ),
        ],
      );
    }
    return Align(
      alignment: Alignment.centerLeft,
      child: TextButton(
        onPressed: _sending ? null : _resend,
        child: const Text('Renvoyer le code'),
      ),
    );
  }
}
