import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../core/theme/colors.dart';

/// Brand status chip — pill shape with tonal background.
/// Mirrors `.cp-chip-*` from styles.css (lines 76-82).
///
/// Status → colour mapping:
///   approved  → sage background / sage2 text  → label "Publiée"
///   pending   → mustard background / #7A5A0F  → label "En attente"
///   rejected  → terra background / terraDeep  → label "Refusée"
///   other     → cream2 background / cocoa2    → raw [status] string
class CpStatusChip extends StatelessWidget {
  final String status;

  const CpStatusChip({super.key, required this.status});

  static const _pendingTextColor = Color(0xFF7A5A0F);

  @override
  Widget build(BuildContext context) {
    final (bg, fg, label) = switch (status) {
      'approved' => (
          CpColors.sage.withValues(alpha: 0.15),
          CpColors.sage2,
          'Publiée',
        ),
      'pending' => (
          CpColors.mustard.withValues(alpha: 0.20),
          _pendingTextColor,
          'En attente',
        ),
      'rejected' => (
          CpColors.terra.withValues(alpha: 0.12),
          CpColors.terraDeep,
          'Refusée',
        ),
      _ => (
          CpColors.cream2,
          CpColors.cocoa2,
          status,
        ),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: GoogleFonts.inter(
          fontSize: 12,
          fontWeight: FontWeight.w500,
          color: fg,
          height: 1,
        ),
      ),
    );
  }
}
