import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import '../../../../core/router/routes.dart';
import '../../../../core/theme/colors.dart';
import '../../../../shared/widgets/cp_card.dart';
import '../../../../shared/widgets/cp_car_illustration.dart';
import '../../../../shared/widgets/cp_status_chip.dart';
import '../../domain/vehicle_summary.dart';

class VehicleCard extends StatelessWidget {
  final VehicleSummary vehicle;
  const VehicleCard({super.key, required this.vehicle});

  static final _priceFormat = NumberFormat('#,###', 'fr_FR');

  @override
  Widget build(BuildContext context) {
    final color = carColorFromId(vehicle.id);
    final variant = carVariantFromModel(vehicle.model, vehicle.id);

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: CpCard(
        onTap: () =>
            context.push(Routes.listingDetailFor(vehicle.id), extra: vehicle),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              // ── Illustration with floating status chip ───
              SizedBox(
                width: 96,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Container(
                      decoration: BoxDecoration(
                        color: CpColors.cream,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      padding: const EdgeInsets.all(5),
                      child: CpCarIllustration(variant: variant, color: color),
                    ),
                    // Status chip — floating top-right
                    Positioned(
                      top: -6,
                      right: -6,
                      child: CpStatusChip(status: vehicle.status),
                    ),
                  ],
                ),
              ),

              const SizedBox(width: 12),

              // ── Info column ────────────────────────────────
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Title: "2018 Toyota RAV4"
                    Text(
                      '${vehicle.year} ${vehicle.make} ${vehicle.model}',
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

                    // Sub-line: "Toi · …"
                    Text(
                      'Toi · ${vehicle.pickupAddress}',
                      style: GoogleFonts.inter(
                        fontSize: 11.5,
                        color: CpColors.cocoa3,
                        height: 1.3,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),

                    const SizedBox(height: 6),

                    // Mono price
                    Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(
                            text: '${_priceFormat.format(vehicle.dailyPriceFcfa)} F',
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

                    // Reject hint
                    if (vehicle.status == 'rejected' &&
                        vehicle.rejectReason != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        '${vehicle.rejectReason} — Modifie et resoumets',
                        style: GoogleFonts.inter(
                          fontSize: 11,
                          color: CpColors.terraDeep,
                          fontStyle: FontStyle.italic,
                          height: 1.3,
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
