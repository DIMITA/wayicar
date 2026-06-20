import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';

class CpCard extends StatelessWidget {
  const CpCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(CpSpacing.stackGap),
    this.dashed = false,
    this.brutalist = false,
    this.color,
    this.onTap,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final bool dashed;
  final bool brutalist;
  final Color? color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final card = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? CpColors.surfaceContainerLowest,
        borderRadius: BorderRadius.circular(CpRadius.lg),
        border: Border.all(
          color: CpColors.outlineVariant,
          width: dashed ? 2 : 1,
        ),
        boxShadow: brutalist ? CpShadows.brutalist : null,
      ),
      child: child,
    );
    if (onTap == null) return card;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(CpRadius.lg),
        onTap: onTap,
        child: card,
      ),
    );
  }
}
