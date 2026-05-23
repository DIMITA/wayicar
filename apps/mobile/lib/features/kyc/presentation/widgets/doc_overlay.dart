import 'package:flutter/material.dart';

/// Semi-transparent overlay with a centered document frame.
/// Used during KYC document capture to guide the user.
class DocOverlay extends StatelessWidget {
  const DocOverlay({super.key});

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final w = constraints.maxWidth;
        final h = constraints.maxHeight;

        // Document frame: 85% of width, ID-card aspect ratio (85.6mm × 54mm ≈ 1.585)
        final frameW = w * 0.85;
        final frameH = frameW / 1.585;
        final left = (w - frameW) / 2;
        final top = (h - frameH) / 2;

        return Stack(
          children: [
            // Dark semi-transparent backdrop
            CustomPaint(
              size: Size(w, h),
              painter: _CutoutPainter(
                frameRect: Rect.fromLTWH(left, top, frameW, frameH),
              ),
            ),
            // Frame border
            Positioned(
              left: left,
              top: top,
              child: Container(
                width: frameW,
                height: frameH,
                decoration: BoxDecoration(
                  border: Border.all(color: Colors.white, width: 2),
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
            ),
            // Corner accents
            _CornerAccent(left: left, top: top, xSign: 1, ySign: 1),
            _CornerAccent(left: left + frameW, top: top, xSign: -1, ySign: 1),
            _CornerAccent(left: left, top: top + frameH, xSign: 1, ySign: -1),
            _CornerAccent(
              left: left + frameW,
              top: top + frameH,
              xSign: -1,
              ySign: -1,
            ),
            // Instruction text
            Positioned(
              bottom: top - 48,
              left: 0,
              right: 0,
              child: const Text(
                'Cadre le document dans le rectangle',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 14,
                  fontWeight: FontWeight.w500,
                  shadows: [
                    Shadow(blurRadius: 4, color: Colors.black54),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _CutoutPainter extends CustomPainter {
  final Rect frameRect;
  _CutoutPainter({required this.frameRect});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = Colors.black.withValues(alpha: 0.55);
    final fullPath = Path()..addRect(Rect.fromLTWH(0, 0, size.width, size.height));
    final cutout = Path()
      ..addRRect(
        RRect.fromRectAndRadius(frameRect, const Radius.circular(8)),
      );
    final combined = Path.combine(PathOperation.difference, fullPath, cutout);
    canvas.drawPath(combined, paint);
  }

  @override
  bool shouldRepaint(_CutoutPainter oldDelegate) =>
      oldDelegate.frameRect != frameRect;
}

class _CornerAccent extends StatelessWidget {
  final double left;
  final double top;
  final double xSign;
  final double ySign;

  const _CornerAccent({
    required this.left,
    required this.top,
    required this.xSign,
    required this.ySign,
  });

  @override
  Widget build(BuildContext context) {
    const size = 20.0;
    const thickness = 3.0;
    return Positioned(
      left: left - (xSign < 0 ? size : 0),
      top: top - (ySign < 0 ? size : 0),
      child: SizedBox(
        width: size,
        height: size,
        child: CustomPaint(
          painter: _CornerPainter(xSign: xSign, ySign: ySign, thickness: thickness),
        ),
      ),
    );
  }
}

class _CornerPainter extends CustomPainter {
  final double xSign;
  final double ySign;
  final double thickness;
  _CornerPainter({required this.xSign, required this.ySign, required this.thickness});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = Colors.white
      ..strokeWidth = thickness
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.square;

    final ox = xSign < 0 ? size.width : 0.0;
    final oy = ySign < 0 ? size.height : 0.0;

    canvas.drawLine(
      Offset(ox, oy),
      Offset(ox + xSign * size.width, oy),
      paint,
    );
    canvas.drawLine(
      Offset(ox, oy),
      Offset(ox, oy + ySign * size.height),
      paint,
    );
  }

  @override
  bool shouldRepaint(_CornerPainter old) => false;
}
