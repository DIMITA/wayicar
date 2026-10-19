import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../core/theme/app_sizes.dart';

/// A Figma line icon from `AppIcons`, tinted with [color] (defaults to the
/// ambient icon colour).
class AppIcon extends StatelessWidget {
  const AppIcon(this.asset, {super.key, this.size = AppSizes.iconM, this.color, this.semanticLabel});

  final String asset;
  final double size;
  final Color? color;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final tint = color ?? IconTheme.of(context).color ?? Theme.of(context).colorScheme.onSurface;
    return SvgPicture.asset(
      asset,
      width: size,
      height: size,
      colorFilter: ColorFilter.mode(tint, BlendMode.srcIn),
      semanticsLabel: semanticLabel,
      excludeFromSemantics: semanticLabel == null,
    );
  }
}
