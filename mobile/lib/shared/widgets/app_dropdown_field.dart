import 'package:flutter/material.dart';

import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// Labelled choice list, laid out like [AppTextField].
class AppDropdownField<T> extends StatelessWidget {
  const AppDropdownField({
    super.key,
    required this.label,
    required this.value,
    required this.items,
    required this.onChanged,
    this.hint = 'Choisissez',
    this.errorText,
  });

  final String label;
  final T? value;

  /// Value → label.
  final Map<T, String> items;
  final ValueChanged<T?> onChanged;
  final String hint;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: context.textStyles.labelMedium),
        AppSpacing.gap8,
        DropdownButtonFormField<T>(
          key: ValueKey(value),
          initialValue: items.containsKey(value) ? value : null,
          isExpanded: true,
          decoration: InputDecoration(errorText: errorText, hintText: hint),
          style: context.textStyles.bodyLarge,
          items: [
            for (final MapEntry(:key, :value) in items.entries) DropdownMenuItem(value: key, child: Text(value)),
          ],
          onChanged: onChanged,
        ),
      ],
    );
  }
}
