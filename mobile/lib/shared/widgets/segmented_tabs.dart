import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// « Onglets » (Figma 12): equal segments, the selected one raised.
class SegmentedTabs<T> extends StatelessWidget {
  const SegmentedTabs({super.key, required this.tabs, required this.selected, required this.onSelected});

  final List<(T value, String label)> tabs;
  final T selected;
  final ValueChanged<T> onSelected;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpacing.s4),
        decoration: BoxDecoration(color: context.tokens.neutralSoft, borderRadius: AppRadii.borderM),
        child: Row(
          children: [
            for (final (index, (value, label)) in tabs.indexed) ...[
              if (index > 0) AppSpacing.gap4,
              Expanded(
                child: _Segment(label: label, selected: value == selected, onTap: () => onSelected(value)),
              ),
            ],
          ],
        ),
      );
}

class _Segment extends StatelessWidget {
  const _Segment({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: selected,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onTap,
          child: Container(
            constraints: const BoxConstraints(minHeight: AppSizes.segmentHeight),
            alignment: Alignment.center,
            decoration: selected
                ? BoxDecoration(
                    color: context.colors.surface,
                    borderRadius: AppRadii.borderS,
                    boxShadow: context.tokens.cardShadow,
                  )
                : null,
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: context.textStyles.labelMedium?.copyWith(
                color: selected ? context.colors.onSurface : context.tokens.textMuted,
              ),
            ),
          ),
        ),
      );
}
