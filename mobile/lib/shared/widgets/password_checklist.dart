import 'package:flutter/material.dart';

import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/password_policy.dart';

/// Live password rules: each line turns green when met (MFC-01D RM-02).
class PasswordChecklist extends StatelessWidget {
  const PasswordChecklist({super.key, required this.check});

  final PasswordCheck check;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final criterion in PasswordCriterion.values)
          Padding(
            padding: const EdgeInsets.only(bottom: AppSpacing.s4),
            child: _CriterionLine(criterion: criterion, met: check.isMet(criterion)),
          ),
      ],
    );
  }
}

class _CriterionLine extends StatelessWidget {
  const _CriterionLine({required this.criterion, required this.met});

  final PasswordCriterion criterion;
  final bool met;

  @override
  Widget build(BuildContext context) {
    final color = met ? context.colors.primary : context.tokens.textMuted;
    return Semantics(
      label: '${criterion.label} : ${met ? 'respecté' : 'non respecté'}',
      excludeSemantics: true,
      child: Row(
        children: [
          Icon(
            met ? Icons.check_circle : Icons.radio_button_unchecked,
            key: ValueKey('${criterion.name}-${met ? 'met' : 'unmet'}'),
            size: AppSizes.iconS,
            color: color,
          ),
          AppSpacing.gap8,
          Expanded(
            child: Text(criterion.label, style: context.textStyles.bodySmall?.copyWith(color: color)),
          ),
        ],
      ),
    );
  }
}
