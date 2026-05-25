import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/router/routes.dart';
import '../../../../core/theme/colors.dart';
import '../../../../core/theme/typography.dart';
import '../../../../shared/widgets/cp_card.dart';
import '../../domain/search_result.dart';

class SearchResultCard extends StatelessWidget {
  final SearchResultItem item;

  const SearchResultCard({super.key, required this.item});

  @override
  Widget build(BuildContext context) {
    final priceFormatter = NumberFormat('#,###', 'fr_FR');

    return CpCard(
      onTap: () => context.push(Routes.vehiclePublicDetailFor(item.id)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // ── Thumbnail ──────────────────────────────────────────
          SizedBox(
            height: 180,
            child: item.thumbnailUrl != null
                ? Image.network(
                    item.thumbnailUrl!,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => _Placeholder(),
                  )
                : const _Placeholder(),
          ),

          // ── Body ───────────────────────────────────────────────
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Title: year + make + model
                Text(
                  '${item.year} ${item.make} ${item.model}',
                  style: CpTypography.title().copyWith(color: CpColors.cocoa),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 4),

                // Subline: address · seats · transmission · fuel
                Text(
                  '${item.pickupAddress} · ${item.seats} places · ${item.transmission} · ${item.fuelType}',
                  style: CpTypography.caption().copyWith(color: CpColors.cocoa3),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 10),

                // Price row
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    // Mono price
                    RichText(
                      text: TextSpan(
                        children: [
                          TextSpan(
                            text: '${priceFormatter.format(item.dailyPriceFcfa)} F',
                            style: CpTypography.monoPrice().copyWith(
                              color: CpColors.cocoa,
                            ),
                          ),
                          TextSpan(
                            text: ' / jour',
                            style: CpTypography.mono().copyWith(
                              color: CpColors.cocoa3,
                            ),
                          ),
                        ],
                      ),
                    ),

                    // "Chauffeur dispo" pill
                    if (item.withDriverAvailable)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: CpColors.mustard.withValues(alpha: 0.25),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          'Chauffeur dispo',
                          style: CpTypography.monoSmall().copyWith(
                            fontSize: 11,
                            color: const Color(0xFF7A5A0F),
                            fontWeight: FontWeight.w600,
                          ),
                        ),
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

class _Placeholder extends StatelessWidget {
  const _Placeholder();

  @override
  Widget build(BuildContext context) {
    return Container(
      color: CpColors.cream2,
      child: const Center(
        child: Icon(
          Icons.directions_car_outlined,
          size: 48,
          color: CpColors.cream3,
        ),
      ),
    );
  }
}
