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
      'approved' => (CpColors.primary,           Colors.white,        'Publiée'),
      'pending'  => (CpColors.secondary,         _pendingTextColor,   'En attente'),
      'rejected' => (CpColors.tertiaryContainer, Colors.white,        'Refusée'),
      _          => (CpColors.surfaceContainer,  CpColors.primaryContainer, status),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        boxShadow: [
          BoxShadow(
            color: CpColors.primary.withValues(alpha: 0.18),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Text(
        label,
        style: GoogleFonts.inter(
          fontSize: 12,
          fontWeight: FontWeight.w600,
          color: fg,
          height: 1,
          letterSpacing: 0.1,
        ),
      ),
    );
  }
}
