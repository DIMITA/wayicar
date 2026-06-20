import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/router/routes.dart';
import '../../../../core/theme/colors.dart';
import '../../../../core/theme/spacing.dart';
import '../../../../core/theme/typography.dart';
import '../../../../shared/widgets/cp_card.dart';
import '../../../../shared/widgets/cp_chip.dart';
import '../../../../shared/widgets/cp_button.dart';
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
    final hostDisplay = item.host.firstName;

    void openDetail() => context.push(Routes.vehiclePublicDetailFor(item.id));

    return CpCard(
      padding: EdgeInsets.zero,
      onTap: openDetail,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // ── Image area (illustration on a tinted surface) ──────
          Stack(
            children: [
              ClipRRect(
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(CpRadius.lg),
                ),
                child: AspectRatio(
                  aspectRatio: 16 / 9,
                  child: Container(
                    color: CpColors.surfaceContainer,
                    padding: const EdgeInsets.all(CpSpacing.stackGap),
                    child: CpCarIllustration(variant: variant, color: color),
                  ),
                ),
              ),
              const Positioned(
                top: CpSpacing.inlineGap,
                left: CpSpacing.inlineGap,
                child: CpChip(
                  label: 'Vérifié',
                  icon: Icons.verified,
                  background: CpColors.primaryContainer,
                  foreground: CpColors.onPrimaryContainer,
                ),
              ),
            ],
          ),
          // ── Info ───────────────────────────────────────────────
          Padding(
            padding: const EdgeInsets.all(CpSpacing.stackGap),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${item.make} ${item.model} · $hostDisplay',
                  style: CpTypography.headlineMd()
                      .copyWith(color: CpColors.onSurface, fontSize: 18),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 4),
                const CpRating(value: null),
                if (item.withDriverAvailable || item.deliveryRadiusKm > 0) ...[
                  const SizedBox(height: CpSpacing.base),
                  Wrap(
                    spacing: 6,
                    runSpacing: 4,
                    children: [
                      if (item.withDriverAvailable)
                        const CpChip(
                          label: 'Chauffeur',
                          background: CpColors.tertiaryContainer,
                          foreground: CpColors.onTertiaryContainer,
                        ),
                      if (item.deliveryRadiusKm > 0)
                        const CpChip(
                          label: 'Livraison',
                          background: CpColors.secondaryContainer,
                          foreground: CpColors.onSecondaryContainer,
                        ),
                    ],
                  ),
                ],
                const SizedBox(height: CpSpacing.stackGap),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'PRIX / JOUR',
                            style: CpTypography.labelMd()
                                .copyWith(color: CpColors.onSurfaceVariant),
                          ),
                          Text(
                            '${priceFormatter.format(item.dailyPriceFcfa)} FCFA',
                            style: CpTypography.headlineMd().copyWith(
                              color: CpColors.primary,
                              fontSize: 18,
                            ),
                          ),
                        ],
                      ),
                    ),
                    CpButton(
                      label: 'Réserver',
                      fullWidth: false,
                      height: 44,
                      onPressed: openDetail,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
