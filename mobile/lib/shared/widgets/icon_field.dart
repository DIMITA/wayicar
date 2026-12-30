import 'package:flutter/material.dart';

import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

/// Added by Material between the icon and the text.
const _materialGap = 4.0;

/// « Champ » with a leading icon (Figma 09, 17, 23, 24).
InputDecoration iconFieldDecoration(BuildContext context, String icon, {String? hint}) => InputDecoration(
      hintText: hint,
      prefixIcon: Padding(
        padding: const EdgeInsets.only(left: AppSpacing.s16 + AppSizes.borderWidth, right: AppSpacing.s12 - _materialGap),
        child: AppIcon(icon, color: context.tokens.textMuted),
      ),
      prefixIconConstraints: const BoxConstraints(minHeight: AppSizes.iconM),
    );
