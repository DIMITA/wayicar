import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/typography.dart';

/// Brand header — mirrors the pattern in HostDashboardMobile (host.jsx lines 95-106)
/// and the title bar in HostListing (line 25).
///
/// Layout:
///   [leading?] [subtitle / title column]   [trailing?]
/// Padding: EdgeInsets.fromLTRB(20, 8, 20, 16)
class CpHeader extends StatelessWidget {
  final String title;

  /// Small muted line above the title (e.g. "3 annonces · 1 en attente")
  final String? subtitle;

  /// Typically a BackButton; placed before the text column when provided.
  final Widget? leading;

  /// Typically a bell icon or avatar; placed at the far right.
  final Widget? trailing;

  const CpHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.leading,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (leading != null) ...[
            leading!,
            const SizedBox(width: 10),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (subtitle != null)
                  Text(
                    subtitle!,
                    style: CpTypography.subtitle().copyWith(
                      color: CpColors.onPrimaryFixedVariant,
                    ),
                  ),
                Text(
                  title,
                  style: CpTypography.h2().copyWith(
                    color: CpColors.primary,
                  ),
                ),
              ],
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}
