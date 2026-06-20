import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';

class CpBanner extends StatelessWidget {
  const CpBanner({
    super.key,
    required this.icon,
    required this.title,
    this.subtitle,
    this.onTap,
    this.background = CpColors.primaryContainer,
    this.foreground = CpColors.onPrimaryContainer,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback? onTap;
  final Color background;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(CpRadius.lg),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(CpSpacing.stackGap),
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(CpRadius.lg),
        ),
        child: Row(
          children: [
            Icon(icon, color: foreground),
            const SizedBox(width: CpSpacing.inlineGap),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: CpTypography.bodyMd().copyWith(
                      color: foreground,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  if (subtitle != null)
                    Text(
                      subtitle!,
                      style: CpTypography.labelMd().copyWith(
                        color: foreground.withValues(alpha: 0.9),
                      ),
                    ),
                ],
              ),
            ),
            Icon(Icons.chevron_right, color: foreground),
          ],
        ),
      ),
    );
  }
}
