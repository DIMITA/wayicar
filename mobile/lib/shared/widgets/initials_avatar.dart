import 'package:flutter/material.dart';

import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_theme.dart';

/// « Avatar » 40 (Figma 15) or, [large], 56 (Figma 07).
class InitialsAvatar extends StatelessWidget {
  const InitialsAvatar(this.initials, {super.key, this.large = false});

  final String initials;
  final bool large;

  @override
  Widget build(BuildContext context) => CircleAvatar(
        radius: (large ? AppSizes.bookingAvatar : AppSizes.ownerInitials) / 2,
        backgroundColor: context.tokens.brandSoft,
        child: Text(
          initials,
          style: (large ? context.textStyles.labelLarge : context.textStyles.labelMedium)
              ?.copyWith(color: context.colors.onPrimaryContainer),
        ),
      );
}
