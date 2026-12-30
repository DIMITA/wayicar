import 'package:flutter/material.dart';

import '../../core/theme/app_sizes.dart';

/// Dashed stroke laid inside its box, as in Figma (16, 17, 19, 23).
class DashedOutline extends CustomPainter {
  const DashedOutline({
    required this.color,
    required this.radius,
    required this.dash,
    this.gap = AppSizes.dashGap,
    this.strokeWidth = AppSizes.dashedBorderWidth,
  });

  final Color color;
  final BorderRadius radius;
  final double dash;
  final double gap;
  final double strokeWidth;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    final outline = _clockwiseFromTopLeft(radius.toRRect(Offset.zero & size).deflate(strokeWidth / 2));
    for (final metric in outline.computeMetrics()) {
      for (var distance = 0.0; distance < metric.length; distance += dash + gap) {
        canvas.drawPath(metric.extractPath(distance, distance + dash), paint);
      }
    }
  }

  /// Figma starts the dashes after the top left corner; `addRRect` does not.
  static Path _clockwiseFromTopLeft(RRect box) => Path()
    ..moveTo(box.left + box.tlRadiusX, box.top)
    ..lineTo(box.right - box.trRadiusX, box.top)
    ..arcToPoint(Offset(box.right, box.top + box.trRadiusY), radius: box.trRadius)
    ..lineTo(box.right, box.bottom - box.brRadiusY)
    ..arcToPoint(Offset(box.right - box.brRadiusX, box.bottom), radius: box.brRadius)
    ..lineTo(box.left + box.blRadiusX, box.bottom)
    ..arcToPoint(Offset(box.left, box.bottom - box.blRadiusY), radius: box.blRadius)
    ..lineTo(box.left, box.top + box.tlRadiusY)
    ..arcToPoint(Offset(box.left + box.tlRadiusX, box.top), radius: box.tlRadius)
    ..close();

  @override
  bool shouldRepaint(DashedOutline oldDelegate) =>
      oldDelegate.color != color || oldDelegate.dash != dash || oldDelegate.radius != radius;
}
