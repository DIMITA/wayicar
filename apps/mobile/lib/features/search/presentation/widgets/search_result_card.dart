import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import '../../../../core/router/routes.dart';
import '../../../../core/theme/colors.dart';
import '../../../../shared/widgets/cp_card.dart';
import '../../../../shared/widgets/cp_car_illustration.dart';
import '../../../../shared/widgets/cp_rating.dart';
import '../../domain/search_result.dart';

class SearchResultCard extends StatelessWidget {
  final SearchResultItem item;

  const SearchResultCard({super.key, required this.item});

  @override
  Widget build(BuildContext context) {
    final priceFormatter = NumberFormat('#,###', 'fr_FR');
    final color = carColorFromId(item.id);
    final variant = carVariantFromModel(item.model, item.id);

    // Host display: "Awa D." — first name + last initial if available
    final hostDisplay = item.host.firstName;

    return CpCard(
      onTap: () {
        context.push(Routes.vehiclePublicDetailFor(item.id));
      },
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            // ── Car illustration ───────────────────────────
            Container(
              width: 96,
              decoration: BoxDecoration(
                color: CpColors.cream,
                borderRadius: BorderRadius.circular(10),
              ),
              padding: const EdgeInsets.all(5),
              child: CpCarIllustration(variant: variant, color: color),
            ),

            const SizedBox(width: 12),

            // ── Info column ────────────────────────────────
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Title: year make model
                  Text(
                    '${item.year} ${item.make} ${item.model}',
                    style: GoogleFonts.bricolageGrotesque(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: CpColors.cocoa,
                      height: 1.2,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),

                  const SizedBox(height: 2),

                  // Sub-line: host · — km
                  Text(
                    '$hostDisplay · — km',
                    style: GoogleFonts.inter(
                      fontSize: 11.5,
                      color: CpColors.cocoa3,
                      height: 1.3,
                    ),
                  ),

                  const SizedBox(height: 4),

                  // Tags row
                  Wrap(
                    spacing: 6,
                    runSpacing: 4,
                    children: [
                      // Rating — always "Nouveau" for now (no rating data)
                      const CpRating(value: null),

                      if (item.withDriverAvailable)
                        _TinyPill(
                          label: 'Chauffeur',
                          bg: CpColors.terra.withValues(alpha: 0.12),
                          fg: const Color(0xFF9A3D1F), // terraDeep
                        ),

                      if (item.deliveryRadiusKm > 0)
                        _TinyPill(
                          label: 'Livraison',
                          bg: CpColors.sage.withValues(alpha: 0.15),
                          fg: CpColors.sage2,
                        ),
                    ],
                  ),

                  const SizedBox(height: 6),

                  // Mono price
                  Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(
                          text: '${priceFormatter.format(item.dailyPriceFcfa)} F',
                          style: GoogleFonts.jetBrainsMono(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: CpColors.cocoa,
                          ),
                        ),
                        TextSpan(
                          text: ' / jour',
                          style: GoogleFonts.jetBrainsMono(
                            fontSize: 12,
                            fontWeight: FontWeight.w400,
                            color: CpColors.cocoa3,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ── Private helper widgets ────────────────────────────────────────────────────

class _TinyPill extends StatelessWidget {
  final String label;
  final Color bg;
  final Color fg;

  const _TinyPill({required this.label, required this.bg, required this.fg});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: GoogleFonts.inter(
          fontSize: 10.5,
          fontWeight: FontWeight.w600,
          color: fg,
          height: 1.2,
        ),
      ),
    );
  }
}
