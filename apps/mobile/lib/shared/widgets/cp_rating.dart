import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme/colors.dart';

/// Inline rating widget — mirrors `Rating` from `shared.jsx`.
///
/// • [value] non-null → star + value + optional (count)
/// • [value] null     → mustard-tinted "Nouveau" badge
class CpRating extends StatelessWidget {
  final double? value;
  final int? count;
  final double size;

  const CpRating({
    super.key,
    required this.value,
    this.count,
    this.size = 13,
  });

  @override
  Widget build(BuildContext context) {
    if (value == null) {
      // "Nouveau" badge
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
        decoration: BoxDecoration(
          color: CpColors.secondary.withValues(alpha: 0.20),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          'Nouveau',
          style: GoogleFonts.inter(
            fontSize: size - 1,
            fontWeight: FontWeight.w600,
            color: CpColors.primaryContainer,
            height: 1.2,
          ),
        ),
      );
    }

    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Icon(
          Icons.star_rounded,
          size: size + 1,
          color: CpColors.secondary,
        ),
        const SizedBox(width: 3),
        Text(
          value!.toStringAsFixed(value! % 1 == 0 ? 0 : 1),
          style: GoogleFonts.inter(
            fontSize: size,
            fontWeight: FontWeight.w600,
            color: CpColors.primary,
            height: 1,
          ),
        ),
        if (count != null) ...[
          const SizedBox(width: 2),
          Text(
            '($count)',
            style: GoogleFonts.inter(
              fontSize: size - 1,
              fontWeight: FontWeight.w500,
              color: CpColors.onPrimaryFixedVariant,
              height: 1,
            ),
          ),
        ],
      ],
    );
  }
}
