import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/routes.dart';
import '../../domain/vehicle_summary.dart';

class VehicleCard extends StatelessWidget {
  final VehicleSummary vehicle;
  const VehicleCard({super.key, required this.vehicle});

  String get _statusLabel => switch (vehicle.status) {
    'approved' => 'Publiée',
    'pending' => 'En attente',
    'rejected' => 'Refusée',
    _ => vehicle.status,
  };

  Color _statusColor(BuildContext context) => switch (vehicle.status) {
    'approved' => Colors.green.shade700,
    'pending' => Colors.orange.shade700,
    'rejected' => Colors.red.shade700,
    _ => Colors.grey,
  };

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      clipBehavior: Clip.antiAlias,
      margin: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        onTap: () => context.push(Routes.listingDetailFor(vehicle.id), extra: vehicle),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Stack(
              children: [
                SizedBox(
                  height: 130,
                  child: vehicle.thumbnailUrl != null
                      ? Image.network(
                          vehicle.thumbnailUrl!,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Container(color: scheme.surfaceContainerHighest),
                        )
                      : Container(color: scheme.surfaceContainerHighest),
                ),
                Positioned(
                  top: 10, right: 10,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: _statusColor(context).withValues(alpha: 0.95),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      _statusLabel,
                      style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${vehicle.year} ${vehicle.make} ${vehicle.model}', style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(
                    '${vehicle.pickupAddress} · ${vehicle.seats} places · ${vehicle.transmission} · ${vehicle.fuelType}',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '${vehicle.dailyPriceFcfa} F / jour',
                    style: const TextStyle(fontFamily: 'JetBrainsMono', fontWeight: FontWeight.w600, fontSize: 13),
                  ),
                  if (vehicle.status == 'rejected' && vehicle.rejectReason != null) Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(
                      '${vehicle.rejectReason} — Modifie et resoumets',
                      style: TextStyle(color: Colors.red.shade900, fontStyle: FontStyle.italic, fontSize: 12),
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
