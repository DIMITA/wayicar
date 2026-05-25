import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import '../../../core/theme/colors.dart';
import '../../../core/theme/typography.dart';
import '../../../shared/widgets/cp_card.dart';
import '../../../shared/widgets/cp_header.dart';
import '../../../shared/widgets/cp_status_chip.dart';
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

  static final _priceFormat = NumberFormat('#,###', 'fr_FR');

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

    // ── Null / not-loaded fallback ───────────────────────────
    if (vehicle == null) {
      return Scaffold(
        backgroundColor: CpColors.paper,
        body: SafeArea(
          child: Column(
            children: [
              CpHeader(
                title: 'Détail',
                leading: const BackButton(),
              ),
              const Expanded(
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
            ],
          ),
        ),
      );
    }

    final photos = vehicle.photos;
    final title = '${vehicle.year} ${vehicle.make} ${vehicle.model}';

    return Scaffold(
      backgroundColor: CpColors.paper,
      body: SafeArea(
        child: ListView(
          children: [
            // ── Brand header ───────────────────────────────
            CpHeader(
              title: title,
              leading: const BackButton(),
            ),

            // ── Photo carousel ────────────────────────────
            if (photos.isNotEmpty)
              SizedBox(
                height: 280,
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
                            color: CpColors.cream2,
                            child: const Center(
                              child: Icon(
                                Icons.directions_car,
                                size: 64,
                                color: CpColors.cocoa3,
                              ),
                            ),
                          ),
                        ),
                        // Slot label — bottom-center
                        Positioned(
                          bottom: 10,
                          left: 0,
                          right: 0,
                          child: Center(
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: CpColors.cocoa.withValues(alpha: 0.75),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                _slotLabel(photo.slot),
                                style: GoogleFonts.inter(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w500,
                                  color: Colors.white,
                                ),
                              ),
                            ),
                          ),
                        ),
                        // Page indicator — bottom-right, JetBrains Mono
                        Positioned(
                          bottom: 10,
                          right: 14,
                          child: Text(
                            '${index + 1}/${photos.length}',
                            style: GoogleFonts.jetBrainsMono(
                              fontSize: 11,
                              color: Colors.white.withValues(alpha: 0.70),
                            ),
                          ),
                        ),
                      ],
                    );
                  },
                ),
              )
            else
              Container(
                height: 280,
                color: CpColors.cream2,
                child: const Center(
                  child: Icon(
                    Icons.directions_car,
                    size: 64,
                    color: CpColors.cocoa3,
                  ),
                ),
              ),

            // ── Status chip ───────────────────────────────
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
              child: Align(
                alignment: Alignment.centerLeft,
                child: CpStatusChip(status: vehicle.status),
              ),
            ),

            // ── Reject banner ─────────────────────────────
            if (vehicle.status == 'rejected' && vehicle.rejectReason != null) ...[
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: CpColors.terra.withValues(alpha: 0.08),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: CpColors.terra.withValues(alpha: 0.30),
                      width: 1,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        vehicle.rejectReason!,
                        style: CpTypography.small().copyWith(
                          color: CpColors.terraDeep,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Tu pourras modifier et resoumettre',
                        style: CpTypography.caption().copyWith(
                          color: CpColors.terraDeep,
                          fontStyle: FontStyle.italic,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
            ],

            const SizedBox(height: 8),

            // ── Specs section ─────────────────────────────
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Caractéristiques',
                    style: CpTypography.title().copyWith(color: CpColors.cocoa),
                  ),
                  const SizedBox(height: 12),
                  _SpecsGrid(vehicle: vehicle, priceFormat: _priceFormat),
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
  final NumberFormat priceFormat;
  const _SpecsGrid({required this.vehicle, required this.priceFormat});

  @override
  Widget build(BuildContext context) {
    final items = <_SpecItem>[
      if (vehicle.plateNumber != null)
        _SpecItem(label: 'Plaque', value: vehicle.plateNumber!),
      _SpecItem(label: 'Carburant', value: vehicle.fuelType),
      _SpecItem(label: 'Boîte', value: vehicle.transmission),
      _SpecItem(label: 'Places', value: '${vehicle.seats}'),
      _SpecItem(
        label: 'Prix / jour',
        value: '${priceFormat.format(vehicle.dailyPriceFcfa)} F CFA',
        mono: true,
      ),
      _SpecItem(label: 'Adresse remise', value: vehicle.pickupAddress),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final cellWidth = (constraints.maxWidth - 12) / 2;
        return Wrap(
          spacing: 12,
          runSpacing: 12,
          children: items
              .map(
                (item) => SizedBox(
                  width: cellWidth,
                  child: _SpecCell(item: item),
                ),
              )
              .toList(),
        );
      },
    );
  }
}

class _SpecItem {
  final String label;
  final String value;
  final bool mono;
  const _SpecItem({required this.label, required this.value, this.mono = false});
}

class _SpecCell extends StatelessWidget {
  final _SpecItem item;
  const _SpecCell({required this.item});

  @override
  Widget build(BuildContext context) {
    return CpCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            item.label.toUpperCase(),
            style: CpTypography.specLabel().copyWith(color: CpColors.cocoa3),
          ),
          const SizedBox(height: 4),
          Text(
            item.value,
            style: item.mono
                ? CpTypography.monoPrice().copyWith(color: CpColors.cocoa)
                : CpTypography.small().copyWith(
                    color: CpColors.cocoa,
                    fontWeight: FontWeight.w600,
                  ),
          ),
        ],
      ),
    );
  }
}
