import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';
import 'cp_card.dart';

class CpStatCard extends StatelessWidget {
  const CpStatCard({
    super.key,
    required this.label,
    required this.value,
    this.decoIcon,
    this.footer,
  });

  final String label;
  final String value;
  final IconData? decoIcon;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    return CpCard(
      padding: const EdgeInsets.all(CpSpacing.stackGap),
      child: Stack(
        children: [
          if (decoIcon != null)
            Positioned(
              right: -16, bottom: -16,
              child: Opacity(
                opacity: 0.05,
                child: Icon(decoIcon, size: 120, color: CpColors.primary),
              ),
            ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label.toUpperCase(),
                style: CpTypography.labelMd()
                    .copyWith(color: CpColors.onSurfaceVariant),
              ),
              const SizedBox(height: CpSpacing.base),
              Text(
                value,
                style: CpTypography.headlineXl()
                    .copyWith(color: CpColors.primary),
              ),
              if (footer != null) ...[
                const SizedBox(height: CpSpacing.stackGap),
                footer!,
              ],
            ],
          ),
        ],
      ),
    );
  }
}
