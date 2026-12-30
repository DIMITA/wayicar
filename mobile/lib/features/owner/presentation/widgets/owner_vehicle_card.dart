import 'package:flutter/material.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/outlined_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../../vehicles/domain/vehicle.dart';
import '../../domain/owner_dashboard.dart';

/// A vehicle of the dashboard (Figma 15).
class OwnerVehicleCard extends StatelessWidget {
  const OwnerVehicleCard({super.key, required this.vehicle, required this.situation, required this.onTap});

  final VehicleSummary vehicle;
  final VehicleSituation situation;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => OutlinedCard(
        onTap: onTap,
        padding: const EdgeInsets.all(AppSpacing.s12),
        child: Row(
          children: [
            VehicleThumbnail.small(vehicle.mainPhotoUrl),
            AppSpacing.gap12,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(vehicle.title, style: context.textStyles.labelMedium),
                  AppSpacing.gap2,
                  Text(situation.detail, style: context.textStyles.bodySmall),
                ],
              ),
            ),
            AppSpacing.gap12,
            StatusBadge(label: situation.label, tone: situation.tone),
          ],
        ),
      );
}
