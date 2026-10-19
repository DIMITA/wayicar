import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_icon.dart';

/// Figma 14 « Devenir propriétaire »: dark card, adds the OWNER role.
class BecomeOwnerCard extends StatelessWidget {
  const BecomeOwnerCard({super.key, required this.onTap, this.isLoading = false});

  final VoidCallback onTap;
  final bool isLoading;

  @override
  Widget build(BuildContext context) {
    final onDark = context.colors.onInverseSurface;
    return Material(
      color: context.colors.inverseSurface,
      borderRadius: AppRadii.borderL,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: isLoading ? null : onTap,
        child: Padding(
          padding: AppSpacing.screenPadding,
          child: Row(
            children: [
              Container(
                width: AppSizes.minTouchTarget,
                height: AppSizes.minTouchTarget,
                alignment: Alignment.center,
                decoration: const BoxDecoration(color: AppColors.blanc10, borderRadius: AppRadii.borderM),
                child: AppIcon(AppIcons.car, size: AppSizes.iconL, color: onDark),
              ),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Rentabilisez votre véhicule',
                        style: context.textStyles.labelLarge?.copyWith(color: onDark)),
                    AppSpacing.gap2,
                    Text(
                      'Mettez-le en location quand vous ne l’utilisez pas.',
                      style: context.textStyles.bodySmall?.copyWith(color: context.colors.outline),
                    ),
                  ],
                ),
              ),
              AppSpacing.gap12,
              isLoading
                  ? SizedBox.square(
                      dimension: AppSizes.progressIndicatorSize,
                      child: CircularProgressIndicator(
                        strokeWidth: AppSizes.progressIndicatorStroke,
                        color: onDark,
                      ),
                    )
                  : AppIcon(AppIcons.chevronRight, color: onDark),
            ],
          ),
        ),
      ),
    );
  }
}
