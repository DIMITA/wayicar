import 'package:flutter/material.dart';
import '../domain/vehicle_summary.dart';
import '../domain/photo_slot.dart';

class VehicleDetailScreen extends StatelessWidget {
  final String vehicleId;
  final VehicleSummary? initial;

  const VehicleDetailScreen({
    super.key,
    required this.vehicleId,
    this.initial,
  });

  String get _statusLabel => switch (initial?.status) {
    'approved' => 'Publiée',
    'pending' => 'En attente',
    'rejected' => 'Refusée',
    _ => initial?.status ?? '',
  };

  Color _statusColor() => switch (initial?.status) {
    'approved' => Colors.green.shade700,
    'pending' => Colors.orange.shade700,
    'rejected' => Colors.red.shade700,
    _ => Colors.grey,
  };

  String _slotLabel(String slot) {
    try {
      final ps = PhotoSlot.values.firstWhere((s) => s.apiValue == slot);
      return ps.label;
    } catch (_) {
      return slot;
    }
  }

  @override
  Widget build(BuildContext context) {
    final vehicle = initial;

    if (vehicle == null) {
      return Scaffold(
        appBar: AppBar(leading: const BackButton()),
        body: const SafeArea(
          child: Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Text(
                'Reviens depuis Mes annonces pour voir le détail de ce véhicule.',
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ),
      );
    }

    final photos = vehicle.photos;

    return Scaffold(
      appBar: AppBar(
        title: Text('${vehicle.year} ${vehicle.make} ${vehicle.model}'),
        leading: const BackButton(),
      ),
      body: SafeArea(
        child: ListView(
          children: [
            // Photo gallery
            if (photos.isNotEmpty)
              SizedBox(
                height: 240,
                child: PageView.builder(
                  itemCount: photos.length,
                  itemBuilder: (context, index) {
                    final photo = photos[index];
                    return Stack(
                      fit: StackFit.expand,
                      children: [
                        Image.network(
                          photo.url,
                          fit: BoxFit.cover,
                          errorBuilder: (_, __, ___) => Container(
                            color: Theme.of(context).colorScheme.surfaceContainerHighest,
                            child: const Icon(Icons.broken_image, size: 48, color: Colors.white54),
                          ),
                        ),
                        Positioned(
                          bottom: 8,
                          left: 0,
                          right: 0,
                          child: Center(
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: Colors.black.withValues(alpha: 0.55),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                _slotLabel(photo.slot),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                            ),
                          ),
                        ),
                        Positioned(
                          bottom: 8,
                          right: 12,
                          child: Text(
                            '${index + 1}/${photos.length}',
                            style: const TextStyle(color: Colors.white70, fontSize: 11),
                          ),
                        ),
                      ],
                    );
                  },
                ),
              )
            else
              Container(
                height: 240,
                color: Theme.of(context).colorScheme.surfaceContainerHighest,
                child: const Center(
                  child: Icon(Icons.directions_car, size: 64, color: Colors.white38),
                ),
              ),

            const SizedBox(height: 16),

            // Status badge
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: _statusColor().withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: _statusColor(), width: 1),
                    ),
                    child: Text(
                      _statusLabel,
                      style: TextStyle(
                        color: _statusColor(),
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ],
              ),
            ),

            // Reject reason banner
            if (vehicle.status == 'rejected' && vehicle.rejectReason != null) ...[
              const SizedBox(height: 12),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.red.shade50,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: Colors.red.shade200),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        vehicle.rejectReason!,
                        style: TextStyle(color: Colors.red.shade900, fontWeight: FontWeight.w500),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Tu pourras modifier et resoumettre',
                        style: TextStyle(
                          color: Colors.red.shade700,
                          fontStyle: FontStyle.italic,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],

            const SizedBox(height: 20),

            // Specs grid
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Caractéristiques', style: Theme.of(context).textTheme.titleSmall),
                  const SizedBox(height: 12),
                  _SpecsGrid(vehicle: vehicle),
                ],
              ),
            ),

            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }
}

class _SpecsGrid extends StatelessWidget {
  final VehicleSummary vehicle;
  const _SpecsGrid({required this.vehicle});

  @override
  Widget build(BuildContext context) {
    final items = <_SpecItem>[
      if (vehicle.plateNumber != null)
        _SpecItem(label: 'Plaque', value: vehicle.plateNumber!),
      _SpecItem(label: 'Carburant', value: vehicle.fuelType),
      _SpecItem(label: 'Boîte', value: vehicle.transmission),
      _SpecItem(label: 'Places', value: '${vehicle.seats}'),
      _SpecItem(label: 'Prix / jour', value: '${vehicle.dailyPriceFcfa} F CFA'),
      _SpecItem(label: 'Adresse remise', value: vehicle.pickupAddress),
    ];

    return Wrap(
      spacing: 12,
      runSpacing: 10,
      children: items.map((item) => _SpecChip(item: item)).toList(),
    );
  }
}

class _SpecItem {
  final String label;
  final String value;
  const _SpecItem({required this.label, required this.value});
}

class _SpecChip extends StatelessWidget {
  final _SpecItem item;
  const _SpecChip({required this.item});

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(minWidth: 140),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            item.label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(color: Colors.grey.shade600),
          ),
          const SizedBox(height: 2),
          Text(item.value, style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
