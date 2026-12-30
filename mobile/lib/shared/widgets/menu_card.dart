import 'package:flutter/material.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

/// White rounded card of menu rows separated by dividers (Figma 14 « Menu »).
class MenuCard extends StatelessWidget {
  const MenuCard({super.key, required this.rows});

  final List<Widget> rows;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: context.colors.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadii.borderL,
        side: BorderSide(color: context.tokens.divider),
      ),
      // Strokes count in the height in Figma.
      child: Padding(
        padding: const EdgeInsets.all(AppSizes.borderWidth),
        child: Column(
          children: [
            for (var i = 0; i < rows.length; i++) ...[
              if (i > 0) const Divider(),
              rows[i],
            ],
          ],
        ),
      ),
    );
  }
}

/// Figma « Ligne de menu »: icon, label, optional value, chevron.
class MenuRow extends StatelessWidget {
  const MenuRow({super.key, required this.leading, required this.label, this.value, this.onTap});

  final Widget leading;
  final String label;
  final String? value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: AppSizes.menuRowHeight),
        child: Padding(
          padding: const EdgeInsets.only(left: AppSpacing.s16, right: AppSpacing.s12),
          child: Row(
            children: [
              IconTheme.merge(
                data: IconThemeData(color: context.colors.onSurface, size: AppSizes.menuIcon),
                child: leading,
              ),
              AppSpacing.gap12,
              Expanded(child: Text(label, style: context.textStyles.bodyLarge)),
              if (value != null) ...[
                AppSpacing.gap8,
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: AppSizes.menuValueMaxWidth),
                  child: Text(
                    value!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
                  ),
                ),
              ],
              if (onTap != null) ...[
                AppSpacing.gap12,
                AppIcon(AppIcons.chevronRight, color: context.tokens.iconMuted),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Menu icon from the Figma set, sized for menu rows.
class MenuIcon extends StatelessWidget {
  const MenuIcon(this.asset, {super.key});

  final String asset;

  @override
  Widget build(BuildContext context) => AppIcon(asset, size: AppSizes.menuIcon);
}
