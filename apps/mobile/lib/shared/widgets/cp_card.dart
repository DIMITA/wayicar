import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';

/// Brand card — white background, 20px radius, cp-line border, soft shadow.
/// Mirrors `.cp-card` from styles.css:
///   background: #fff; border-radius: 20px; border: 1px solid var(--cp-line);
///   box-shadow: 0 1px 0 rgba(36,23,18,0.03), 0 8px 24px rgba(36,23,18,0.04);
///
/// Optional [onTap] wraps content in an InkWell with matching borderRadius.
/// Optional [padding] applies inner spacing.
class CpCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? padding;
  final VoidCallback? onTap;

  const CpCard({
    super.key,
    required this.child,
    this.padding,
    this.onTap,
  });

  static const _radius = BorderRadius.all(Radius.circular(20));

  @override
  Widget build(BuildContext context) {
    Widget content = padding != null ? Padding(padding: padding!, child: child) : child;

    if (onTap != null) {
      content = InkWell(
        onTap: onTap,
        borderRadius: _radius,
        child: content,
      );
    }

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: _radius,
        border: Border.all(
          color: CpColors.cocoa.withValues(alpha: 0.10),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: CpColors.cocoa.withValues(alpha: 0.03),
            blurRadius: 0,
            offset: const Offset(0, 1),
          ),
          BoxShadow(
            color: CpColors.cocoa.withValues(alpha: 0.04),
            blurRadius: 24,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: content,
    );
  }
}
