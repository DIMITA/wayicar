import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';

class CpProgressBar extends StatelessWidget {
  const CpProgressBar({
    super.key,
    required this.value,
    this.background = CpColors.secondaryContainer,
    this.foreground = CpColors.primaryContainer,
    this.height = 6,
  });

  final double value;
  final Color background;
  final Color foreground;
  final double height;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(CpRadius.full),
      child: LinearProgressIndicator(
        value: value.clamp(0, 1),
        minHeight: height,
        backgroundColor: background,
        valueColor: AlwaysStoppedAnimation<Color>(foreground),
      ),
    );
  }
}
