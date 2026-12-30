import 'package:flutter/material.dart';

import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// Layout of the Figma « Champ »: label, control, then the helper or the
/// error, all aligned on the left edge.
class LabelledField extends StatelessWidget {
  const LabelledField({super.key, required this.label, required this.child, this.helperText, this.errorText});

  final String label;
  final Widget child;
  final String? helperText;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    final message = errorText ?? helperText;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: context.textStyles.labelMedium),
        AppSpacing.gap8,
        child,
        if (message != null) ...[
          AppSpacing.gap8,
          Semantics(
            liveRegion: errorText != null,
            child: Text(
              message,
              style: context.textStyles.bodySmall?.copyWith(color: errorText == null ? null : context.colors.error),
            ),
          ),
        ],
      ],
    );
  }
}

extension FieldErrorBorders on InputDecoration {
  /// Error borders without the message of [InputDecoration.errorText], which
  /// [LabelledField] shows.
  InputDecoration withError(BuildContext context, {required bool hasError}) {
    if (!hasError) return this;
    final theme = Theme.of(context).inputDecorationTheme;
    return copyWith(enabledBorder: theme.errorBorder, focusedBorder: theme.focusedErrorBorder);
  }
}
