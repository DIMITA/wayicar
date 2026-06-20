import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';

/// Geometric car body variants — mirrors shared.jsx `CarIllustration`.
enum CarVariant { sedan, hatch, suv, mini, miniBus }

// ── Color palette (deterministic from vehicle id) ───────────────────────────
const _kPalette = [
  CpColors.tertiaryContainer,
  CpColors.secondary,
  CpColors.primary,
  CpColors.primaryContainer,
  CpColors.secondaryContainer,
];

/// Pick a deterministic body color from [id] so the same vehicle always gets
/// the same color across sessions.
Color carColorFromId(String id) => _kPalette[id.hashCode.abs() % _kPalette.length];

/// Pick a variant from the vehicle model name, or fall back deterministically.
CarVariant carVariantFromModel(String model, String id) {
  final m = model.toLowerCase();
  if (m.contains('suv') || m.contains('rav') || m.contains('prado') ||
      m.contains('hilux') || m.contains('ranger') || m.contains('4runner') ||
      m.contains('crv') || m.contains('hrv') || m.contains('tucson') ||
      m.contains('vitara') || m.contains('highlander') || m.contains('pilot')) {
    return CarVariant.suv;
  }
  if (m.contains('minibus') || m.contains('mini bus') || m.contains('hiace') ||
      m.contains('transit') || m.contains('sprinter') || m.contains('coaster')) {
    return CarVariant.miniBus;
  }
  if (m.contains('logan') || m.contains('sedan') || m.contains('clio') ||
      m.contains('corolla') || m.contains('civic') || m.contains('camry') ||
      m.contains('accent') || m.contains('elantra') || m.contains('aveo')) {
    return CarVariant.sedan;
  }
  if (m.contains('polo') || m.contains('golf') || m.contains('yaris') ||
      m.contains('swift') || m.contains('fiesta') || m.contains('hatch') ||
      m.contains('205') || m.contains('208') || m.contains('206')) {
    return CarVariant.hatch;
  }
  if (m.contains('i10') || m.contains('i20') || m.contains('spark') ||
      m.contains('picanto') || m.contains('mini') || m.contains('smart') ||
      m.contains('alto') || m.contains('saxo') || m.contains('beat')) {
    return CarVariant.mini;
  }
  // Deterministic fallback
  final variants = CarVariant.values;
  return variants[id.hashCode.abs() % variants.length];
}

/// Stateless widget that draws a stylized car side-profile illustration using
/// [CustomPainter]. Mirrors `CarIllustration` from `shared.jsx`.
///
/// Renders at the size provided by the parent; the logical viewBox is 200×88.
class CpCarIllustration extends StatelessWidget {
  final CarVariant variant;
  final Color color;

  const CpCarIllustration({
    super.key,
    this.variant = CarVariant.sedan,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return AspectRatio(
      aspectRatio: 200 / 88,
      child: CustomPaint(
        painter: _CarPainter(variant: variant, color: color),
      ),
    );
  }
}

// ── Painter ───────────────────────────────────────────────────────────────────

class _CarPainter extends CustomPainter {
  final CarVariant variant;
  final Color color;

  const _CarPainter({required this.variant, required this.color});

  // Design constants (from shared.jsx)
  static const _cream = Color(0xF2F4EBDD); // #F4EBDD at 90% = 0xF2
  static const _accent = CpColors.primaryContainer;
  static const _mustard = CpColors.secondary;

  @override
  void paint(Canvas canvas, Size size) {
    final sx = size.width / 200;
    final sy = size.height / 88;

    // Helper: scale a logical point to canvas point
    Offset p(double x, double y) => Offset(x * sx, y * sy);

    // Helper: scale a logical Rect to canvas Rect
    Rect r(double x, double y, double w, double h) =>
        Rect.fromLTWH(x * sx, y * sy, w * sx, h * sy);

    final bodyPaint = Paint()..color = color;
    final windowPaint = Paint()..color = _cream;
    final accentPaint = Paint()..color = _accent.withValues(alpha: 0.5);
    final headlightPaint = Paint()..color = _mustard;
    final wheelOuterPaint = Paint()..color = _accent;
    final wheelMidPaint = Paint()..color = _cream;
    final wheelInnerPaint = Paint()..color = _accent;

    // Draw body shape
    _drawBody(canvas, sx, sy, p, r, bodyPaint);

    // Draw windows
    _drawWindows(canvas, sx, sy, p, windowPaint);

    // Draw B-pillar
    _drawBPillar(canvas, sx, sy, r, accentPaint);

    // Draw headlight
    _drawHeadlight(canvas, sx, sy, r, headlightPaint);

    // Draw wheels
    for (final cx in _wheelCenters) {
      // Outer wheel
      canvas.drawCircle(p(cx, 72), 12 * sx, wheelOuterPaint);
      // Mid (cream)
      canvas.drawCircle(p(cx, 72), 6 * sx, wheelMidPaint);
      // Hub dot
      canvas.drawCircle(p(cx, 72), 2.5 * sx, wheelInnerPaint);
    }
  }

  List<double> get _wheelCenters {
    switch (variant) {
      case CarVariant.sedan:  return [50, 162];
      case CarVariant.hatch:  return [50, 162];
      case CarVariant.suv:    return [50, 168];
      case CarVariant.mini:   return [60, 144];
      case CarVariant.miniBus: return [44, 158];
    }
  }

  void _drawBody(Canvas canvas, double sx, double sy,
      Offset Function(double, double) p,
      Rect Function(double, double, double, double) r,
      Paint paint,) {
    final path = Path();
    switch (variant) {
      case CarVariant.sedan:
        path.moveTo(14 * sx, 60 * sy);
        path.lineTo(26 * sx, 36 * sy);
        path.quadraticBezierTo(34 * sx, 28 * sy, 50 * sx, 28 * sy);
        path.lineTo(120 * sx, 28 * sy);
        path.quadraticBezierTo(140 * sx, 28 * sy, 152 * sx, 38 * sy);
        path.lineTo(186 * sx, 50 * sy);
        path.quadraticBezierTo(194 * sx, 52 * sy, 194 * sx, 60 * sy);
        path.lineTo(194 * sx, 70 * sy);
        path.quadraticBezierTo(194 * sx, 76 * sy, 188 * sx, 76 * sy);
        path.lineTo(14 * sx, 76 * sy);
        path.quadraticBezierTo(8 * sx, 76 * sy, 8 * sx, 70 * sy);
        path.close();
      case CarVariant.hatch:
        path.moveTo(14 * sx, 60 * sy);
        path.lineTo(24 * sx, 34 * sy);
        path.quadraticBezierTo(32 * sx, 24 * sy, 48 * sx, 24 * sy);
        path.lineTo(132 * sx, 24 * sy);
        path.quadraticBezierTo(146 * sx, 24 * sy, 154 * sx, 36 * sy);
        path.lineTo(186 * sx, 50 * sy);
        path.quadraticBezierTo(194 * sx, 52 * sy, 194 * sx, 60 * sy);
        path.lineTo(194 * sx, 70 * sy);
        path.quadraticBezierTo(194 * sx, 76 * sy, 188 * sx, 76 * sy);
        path.lineTo(14 * sx, 76 * sy);
        path.quadraticBezierTo(8 * sx, 76 * sy, 8 * sx, 70 * sy);
        path.close();
      case CarVariant.suv:
        path.moveTo(10 * sx, 56 * sy);
        path.lineTo(18 * sx, 30 * sy);
        path.quadraticBezierTo(26 * sx, 20 * sy, 44 * sx, 20 * sy);
        path.lineTo(150 * sx, 20 * sy);
        path.quadraticBezierTo(166 * sx, 20 * sy, 176 * sx, 30 * sy);
        path.lineTo(190 * sx, 44 * sy);
        path.quadraticBezierTo(198 * sx, 48 * sy, 198 * sx, 58 * sy);
        path.lineTo(198 * sx, 70 * sy);
        path.quadraticBezierTo(198 * sx, 78 * sy, 190 * sx, 78 * sy);
        path.lineTo(10 * sx, 78 * sy);
        path.quadraticBezierTo(4 * sx, 78 * sy, 4 * sx, 70 * sy);
        path.close();
      case CarVariant.mini:
        path.moveTo(28 * sx, 58 * sy);
        path.lineTo(36 * sx, 38 * sy);
        path.quadraticBezierTo(44 * sx, 30 * sy, 60 * sx, 30 * sy);
        path.lineTo(120 * sx, 30 * sy);
        path.quadraticBezierTo(132 * sx, 30 * sy, 140 * sx, 40 * sy);
        path.lineTo(156 * sx, 50 * sy);
        path.quadraticBezierTo(162 * sx, 52 * sy, 162 * sx, 60 * sy);
        path.lineTo(162 * sx, 70 * sy);
        path.quadraticBezierTo(162 * sx, 76 * sy, 156 * sx, 76 * sy);
        path.lineTo(28 * sx, 76 * sy);
        path.quadraticBezierTo(22 * sx, 76 * sy, 22 * sx, 70 * sy);
        path.close();
      case CarVariant.miniBus:
        final rr = RRect.fromRectAndRadius(
          Rect.fromLTWH(8 * sx, 18 * sy, 182 * sx, 60 * sy),
          Radius.circular(8 * sx),
        );
        canvas.drawRRect(rr, paint);
        return; // early return; windows drawn separately
    }
    canvas.drawPath(path, paint);
  }

  void _drawWindows(Canvas canvas, double sx, double sy,
      Offset Function(double, double) p,
      Paint windowPaint,) {
    final path = Path();
    switch (variant) {
      case CarVariant.sedan:
        path.moveTo(44 * sx, 36 * sy);
        path.quadraticBezierTo(50 * sx, 30 * sy, 60 * sx, 30 * sy);
        path.lineTo(108 * sx, 30 * sy);
        path.quadraticBezierTo(120 * sx, 30 * sy, 128 * sx, 38 * sy);
        path.lineTo(138 * sx, 50 * sy);
        path.lineTo(48 * sx, 50 * sy);
        path.close();
        canvas.drawPath(path, windowPaint);
      case CarVariant.hatch:
        path.moveTo(40 * sx, 34 * sy);
        path.quadraticBezierTo(46 * sx, 28 * sy, 56 * sx, 28 * sy);
        path.lineTo(120 * sx, 28 * sy);
        path.quadraticBezierTo(132 * sx, 28 * sy, 138 * sx, 36 * sy);
        path.lineTo(150 * sx, 50 * sy);
        path.lineTo(44 * sx, 50 * sy);
        path.close();
        canvas.drawPath(path, windowPaint);
      case CarVariant.suv:
        path.moveTo(40 * sx, 28 * sy);
        path.quadraticBezierTo(46 * sx, 24 * sy, 56 * sx, 24 * sy);
        path.lineTo(140 * sx, 24 * sy);
        path.quadraticBezierTo(152 * sx, 24 * sy, 158 * sx, 32 * sy);
        path.lineTo(168 * sx, 44 * sy);
        path.lineTo(46 * sx, 44 * sy);
        path.close();
        canvas.drawPath(path, windowPaint);
      case CarVariant.mini:
        path.moveTo(50 * sx, 38 * sy);
        path.quadraticBezierTo(56 * sx, 32 * sy, 66 * sx, 32 * sy);
        path.lineTo(110 * sx, 32 * sy);
        path.quadraticBezierTo(120 * sx, 32 * sy, 126 * sx, 38 * sy);
        path.lineTo(134 * sx, 50 * sy);
        path.lineTo(54 * sx, 50 * sy);
        path.close();
        canvas.drawPath(path, windowPaint);
      case CarVariant.miniBus:
        // Four rectangular windows
        for (final rect in [
          Rect.fromLTWH(20 * sx, 28 * sy, 32 * sx, 18 * sy),
          Rect.fromLTWH(58 * sx, 28 * sy, 32 * sx, 18 * sy),
          Rect.fromLTWH(96 * sx, 28 * sy, 32 * sx, 18 * sy),
          Rect.fromLTWH(134 * sx, 28 * sy, 32 * sx, 18 * sy),
        ]) {
          canvas.drawRect(rect, windowPaint);
        }
    }
  }

  void _drawBPillar(Canvas canvas, double sx, double sy,
      Rect Function(double, double, double, double) r,
      Paint paint,) {
    switch (variant) {
      case CarVariant.sedan:
        canvas.drawRect(r(86, 30, 3, 22), paint);
      case CarVariant.hatch:
        canvas.drawRect(r(84, 28, 3, 22), paint);
      case CarVariant.suv:
        canvas.drawRect(r(96, 24, 3, 20), paint);
      case CarVariant.mini:
        // no B-pillar in original mini variant
        break;
      case CarVariant.miniBus:
        // no B-pillar
        break;
    }
  }

  void _drawHeadlight(Canvas canvas, double sx, double sy,
      Rect Function(double, double, double, double) r,
      Paint paint,) {
    final rrPaint = paint;
    switch (variant) {
      case CarVariant.sedan:
        canvas.drawRRect(
          RRect.fromRectAndRadius(r(180, 58, 10, 3), const Radius.circular(1.5)),
          rrPaint,
        );
      case CarVariant.hatch:
        canvas.drawRRect(
          RRect.fromRectAndRadius(r(180, 58, 10, 3), const Radius.circular(1.5)),
          rrPaint,
        );
      case CarVariant.suv:
        canvas.drawRRect(
          RRect.fromRectAndRadius(r(184, 56, 10, 3), const Radius.circular(1.5)),
          rrPaint,
        );
      case CarVariant.mini:
        canvas.drawRRect(
          RRect.fromRectAndRadius(r(148, 58, 8, 3), const Radius.circular(1.5)),
          rrPaint,
        );
      case CarVariant.miniBus:
        canvas.drawRRect(
          RRect.fromRectAndRadius(r(180, 56, 8, 3), const Radius.circular(1.5)),
          rrPaint,
        );
    }
  }

  @override
  bool shouldRepaint(_CarPainter old) =>
      old.variant != variant || old.color != color;
}
