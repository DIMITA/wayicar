import 'package:flutter/material.dart';

import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';
import 'form_screen.dart';

/// Placeholder for a tab whose module comes later in the cahier order.
class ComingSoonScreen extends StatelessWidget {
  const ComingSoonScreen({
    super.key,
    required this.title,
    required this.icon,
    required this.message,
    this.showBack = false,
  });

  final String title;
  final String icon;
  final String message;

  /// A pushed screen keeps its back button; a tab has none.
  final bool showBack;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: showBack ? AppHeader(title: title) : AppBar(title: Text(title), automaticallyImplyLeading: false),
      body: Center(
        child: Padding(
          padding: AppSpacing.screenPadding,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              CircleAvatar(
                radius: AppSizes.avatar / 2,
                backgroundColor: context.tokens.brandSoft,
                child: AppIcon(icon, size: AppSizes.iconL, color: context.colors.primary),
              ),
              AppSpacing.gap16,
              Text(message, textAlign: TextAlign.center, style: context.textStyles.bodyLarge),
            ],
          ),
        ),
      ),
    );
  }
}
