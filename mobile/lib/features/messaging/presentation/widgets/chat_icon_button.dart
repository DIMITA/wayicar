import 'package:flutter/material.dart';

import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_icon.dart';

/// 44 × 44, icon alone.
class ChatIconButton extends StatelessWidget {
  const ChatIconButton({super.key, required this.icon, required this.label, required this.onPressed});

  final String icon;
  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: AppSizes.minTouchTarget,
        child: IconButton(
          tooltip: label,
          padding: EdgeInsets.zero,
          onPressed: onPressed,
          icon: AppIcon(icon, color: context.colors.onSurface),
        ),
      );
}
