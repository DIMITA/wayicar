import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart' show CpSpacing, CpRadius;
import '../../core/theme/typography.dart';

enum CpButtonVariant { primary, tertiaryContainer, outline, text }

class CpButton extends StatelessWidget {
  const CpButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.variant = CpButtonVariant.primary,
    this.height = 64,
    this.fullWidth = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final CpButtonVariant variant;
  final double height;
  final bool fullWidth;

  @override
  Widget build(BuildContext context) {
    late Color bg, fg;
    Border? border;
    switch (variant) {
      case CpButtonVariant.primary:
        bg = CpColors.primary; fg = CpColors.onPrimary;
      case CpButtonVariant.tertiaryContainer:
        bg = CpColors.tertiaryContainer; fg = CpColors.onTertiaryContainer;
      case CpButtonVariant.outline:
        bg = Colors.transparent; fg = CpColors.primary;
        border = Border.all(color: CpColors.outlineVariant);
      case CpButtonVariant.text:
        bg = Colors.transparent; fg = CpColors.primary;
    }
    return SizedBox(
      width: fullWidth ? double.infinity : null,
      height: height,
      child: CpPressable(
        onPressed: onPressed,
        child: Container(
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(CpRadius.lg),
            border: border,
          ),
          padding: const EdgeInsets.symmetric(horizontal: CpSpacing.stackGap),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[
                Icon(icon, color: fg),
                const SizedBox(width: CpSpacing.base),
              ],
              Text(
                label,
                style: CpTypography.bodyMd()
                    .copyWith(color: fg, fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class CpIconButton extends StatelessWidget {
  const CpIconButton({
    super.key,
    required this.icon,
    required this.onPressed,
    this.background = Colors.transparent,
    this.foreground = CpColors.primary,
    this.size = 40,
    this.borderColor,
  });

  final IconData icon;
  final VoidCallback? onPressed;
  final Color background;
  final Color foreground;
  final double size;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    return CpPressable(
      onPressed: onPressed,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: background,
          shape: BoxShape.circle,
          border: borderColor != null ? Border.all(color: borderColor!) : null,
        ),
        child: Icon(icon, color: foreground, size: size * 0.5),
      ),
    );
  }
}

/// active:scale-95 — réduit légèrement à l'appui. Réutilisable (public).
class CpPressable extends StatefulWidget {
  const CpPressable({super.key, required this.child, required this.onPressed});
  final Widget child;
  final VoidCallback? onPressed;
  @override
  State<CpPressable> createState() => _CpPressableState();
}

class _CpPressableState extends State<CpPressable> {
  double _scale = 1;
  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _scale = 0.95),
      onTapUp: (_) => setState(() => _scale = 1),
      onTapCancel: () => setState(() => _scale = 1),
      onTap: widget.onPressed,
      child: AnimatedScale(
        scale: _scale,
        duration: const Duration(milliseconds: 100),
        child: widget.child,
      ),
    );
  }
}
