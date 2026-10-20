import 'package:flutter/material.dart';

import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// A label and its value on one line; the value is emphasised for totals.
class AmountRow extends StatelessWidget {
  const AmountRow(this.label, this.value, {super.key, this.emphasised = false});

  final String label;
  final String value;
  final bool emphasised;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(child: Text(label, style: emphasised ? context.textStyles.labelLarge : context.textStyles.bodyMedium)),
        AppSpacing.gap12,
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.end,
            style: emphasised ? context.tokens.price : context.textStyles.bodyMedium,
          ),
        ),
      ],
    ),
  );
}
