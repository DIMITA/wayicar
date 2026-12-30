import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../core/theme/app_sizes.dart';

/// A Figma line icon from `AppIcons`, tinted with [color] (defaults to the
/// ambient icon colour). Its stroke stays 1.75 px at every [size], as in Figma.
class AppIcon extends StatelessWidget {
  const AppIcon(this.asset, {super.key, this.size = AppSizes.iconM, this.color, this.semanticLabel});

  final String asset;
  final double size;
  final Color? color;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final tint = color ?? IconTheme.of(context).color ?? Theme.of(context).colorScheme.onSurface;
    return SvgPicture(
      _LineIconLoader(asset, size),
      width: size,
      height: size,
      colorFilter: ColorFilter.mode(tint, BlendMode.srcIn),
      semanticsLabel: semanticLabel,
      excludeFromSemantics: semanticLabel == null,
    );
  }
}

final _viewBoxWidth = RegExp(r'viewBox="0 0 ([\d.]+) ');
final _strokeWidth = RegExp(r'stroke-width="([\d.]+)"');

/// Rewrites the strokes of [svg] so that they keep their width once the icon
/// is scaled to [size].
@visibleForTesting
String withConstantStroke(String svg, double size) {
  final viewBox = _viewBoxWidth.firstMatch(svg);
  if (viewBox == null) return svg;
  final ratio = double.parse(viewBox[1]!) / size;
  return svg.replaceAllMapped(_strokeWidth, (match) => 'stroke-width="${double.parse(match[1]!) * ratio}"');
}

class _LineIconLoader extends SvgLoader<String> {
  const _LineIconLoader(this.asset, this.size);

  final String asset;
  final double size;

  @override
  Future<String?> prepareMessage(BuildContext? context) => DefaultAssetBundle.of(context!).loadString(asset);

  @override
  String provideSvg(String? message) => withConstantStroke(message!, size);

  @override
  int get hashCode => Object.hash(asset, size, theme, colorMapper);

  @override
  bool operator ==(Object other) => other is _LineIconLoader && other.asset == asset && other.size == size;
}
