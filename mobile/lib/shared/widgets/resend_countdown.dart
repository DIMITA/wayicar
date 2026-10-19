import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

/// « Renvoyer le code dans 0:42 », then a resend link (Figma 04 « Renvoi »).
class ResendCountdown extends StatefulWidget {
  const ResendCountdown({super.key, required this.cooldown, required this.onResend});

  final Duration cooldown;

  /// Restarts the countdown once the future completes.
  final Future<void> Function() onResend;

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
    _start();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _start() {
    _remaining = widget.cooldown.inSeconds;
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() => _remaining--);
      if (_remaining <= 0) timer.cancel();
    });
  }

  Future<void> _resend() async {
    setState(() => _sending = true);
    await widget.onResend();
    if (!mounted) return;
    setState(() {
      _sending = false;
      _start();
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_remaining > 0) {
      final minutes = _remaining ~/ 60;
      final seconds = (_remaining % 60).toString().padLeft(2, '0');
      return Row(
        children: [
          AppIcon(AppIcons.clock, size: AppSizes.iconM, color: context.tokens.textMuted),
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
