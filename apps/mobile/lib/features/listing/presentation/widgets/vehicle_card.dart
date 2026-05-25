import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/router/routes.dart';
import '../../../../core/theme/colors.dart';
import '../../../../core/theme/typography.dart';
import '../../../../shared/widgets/cp_card.dart';
import '../../../../shared/widgets/cp_status_chip.dart';
import '../../domain/vehicle_summary.dart';

class VehicleCard extends StatelessWidget {
  final VehicleSummary vehicle;
  const VehicleCard({super.key, required this.vehicle});

  static final _priceFormat = NumberFormat('#,###', 'fr_FR');

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: CpCard(
        onTap: () => context.push(Routes.listingDetailFor(vehicle.id), extra: vehicle),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // ── Photo + status chip ──────────────────────────
            Stack(
              children: [
                SizedBox(
                  height: 180,
                  width: double.infinity,
                  child: vehicle.thumbnailUrl != null
                      ? Image.network(
                          vehicle.thumbnailUrl!,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) =>
                              Container(color: CpColors.cream2),
                        )
                      : Container(color: CpColors.cream2),
                ),
                Positioned(
                  top: 12,
                  right: 12,
                  child: CpStatusChip(status: vehicle.status),
                ),
              ],
            ),

            // ── Text info ────────────────────────────────────
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Title: "2018 Toyota RAV4"
                  Text(
                    '${vehicle.year} ${vehicle.make} ${vehicle.model}',
                    style: CpTypography.title().copyWith(color: CpColors.cocoa),
                  ),
                  const SizedBox(height: 4),

                  // Sub-line
                  Text(
                    '${vehicle.pickupAddress} · ${vehicle.seats} places'
                    ' · ${vehicle.transmission} · ${vehicle.fuelType}',
                    style: CpTypography.caption().copyWith(color: CpColors.cocoa3),
                  ),
                  const SizedBox(height: 8),

                  // Price — JetBrains Mono with French thousand separator
                  Text.rich(
                    TextSpan(
                      text: _priceFormat.format(vehicle.dailyPriceFcfa),
                      style: CpTypography.monoPrice().copyWith(color: CpColors.cocoa),
                      children: [
                        TextSpan(
                          text: ' F / jour',
                          style: CpTypography.monoPrice().copyWith(
                            color: CpColors.cocoa3,
                            fontWeight: FontWeight.w400,
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Reject hint
                  if (vehicle.status == 'rejected' && vehicle.rejectReason != null) ...[
                    const SizedBox(height: 8),
                    Text(
                      '${vehicle.rejectReason} — Modifie et resoumets',
                      style: CpTypography.caption().copyWith(
                        color: CpColors.terraDeep,
                        fontStyle: FontStyle.italic,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
