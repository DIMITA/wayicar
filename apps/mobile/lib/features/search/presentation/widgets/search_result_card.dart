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
    final hostDisplay = item.host.firstName;
    final thumb = item.thumbnailUrl;

    void openDetail() => context.push(Routes.vehiclePublicDetailFor(item.id));

    return CpCard(
      padding: EdgeInsets.zero,
      onTap: openDetail,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // ── Photo (16:9), badge + favorite overlay ─────────────
          Stack(
            children: [
              ClipRRect(
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(CpRadius.lg),
                ),
                child: AspectRatio(
                  aspectRatio: 16 / 9,
                  child: thumb != null
                      ? Image.network(
                          thumb,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => _fallback(),
                          loadingBuilder: (ctx, child, progress) =>
                              progress == null ? child : _fallback(),
                        )
                      : _fallback(),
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
              Positioned(
                top: CpSpacing.inlineGap,
                right: CpSpacing.inlineGap,
                child: Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(
                    color:
                        CpColors.surfaceContainerLowest.withValues(alpha: 0.9),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.favorite_border,
                      size: 18, color: CpColors.primary,),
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
                                color: CpColors.primary, fontSize: 18,),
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

  /// Illustration fallback when no photo / load fails.
  Widget _fallback() {
    return Container(
      color: CpColors.surfaceContainer,
      padding: const EdgeInsets.all(CpSpacing.stackGap),
      child: CpCarIllustration(
        variant: carVariantFromModel(item.model, item.id),
        color: carColorFromId(item.id),
      ),
    );
  }
}
