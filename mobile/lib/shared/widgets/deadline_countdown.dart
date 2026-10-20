import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/clock.dart';
import '../../core/utils/remaining_time.dart';
import 'app_icon.dart';

/// « Il reste 1 h 45 min », refreshed every second, « Délai dépassé » after.
class DeadlineCountdown extends ConsumerStatefulWidget {
  const DeadlineCountdown({super.key, required this.deadline, this.label = 'Temps restant'});

  final DateTime deadline;
  final String label;

  @override
  ConsumerState<DeadlineCountdown> createState() => _DeadlineCountdownState();
}

class _DeadlineCountdownState extends ConsumerState<DeadlineCountdown> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final remaining = widget.deadline.difference(ref.read(clockProvider)());
    final over = remaining <= Duration.zero;
    if (over) _timer?.cancel();
    final color = over ? context.tokens.danger : context.tokens.warning;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s8),
      decoration: BoxDecoration(
        color: over ? context.tokens.dangerSoft : context.tokens.warningSoft,
        borderRadius: AppRadii.borderM,
      ),
      child: Row(
        children: [
          AppIcon(AppIcons.clock, size: AppSizes.iconM, color: color),
          AppSpacing.gap8,
          Expanded(
            child: Text(
              over ? expiredDeadlineLabel : '${widget.label} : ${formatRemaining(remaining)}',
              style: context.textStyles.labelLarge?.copyWith(color: color),
            ),
          ),
        ],
      ),
    );
  }
}
