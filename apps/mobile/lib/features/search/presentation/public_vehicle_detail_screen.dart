import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import '../../../core/theme/colors.dart';
import '../../../core/theme/typography.dart';
import '../../../shared/widgets/cp_card.dart';
import '../data/vehicles_public_repository.dart';
import '../domain/public_vehicle_detail.dart';

class PublicVehicleDetailScreen extends ConsumerWidget {
  final String vehicleId;

  const PublicVehicleDetailScreen({super.key, required this.vehicleId});

  static final _fmt = NumberFormat('#,###', 'fr_FR');

  void _onReserveTap(BuildContext context) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Phase C : réservation à venir')),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(publicVehicleProvider(vehicleId));

    return async.when(
      loading: () => Scaffold(
        backgroundColor: CpColors.paper,
        body: const Center(child: CircularProgressIndicator()),
      ),
      error: (err, _) {
        final msg = err.toString();
        final isNotFound =
            msg.contains('404') || msg.contains('not_found');
        return Scaffold(
          backgroundColor: CpColors.paper,
          appBar: AppBar(
            backgroundColor: CpColors.paper,
            elevation: 0,
            leading: const BackButton(color: CpColors.cocoa),
          ),
          body: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    isNotFound
                        ? 'Véhicule introuvable'
                        : 'Erreur de chargement',
                    style: CpTypography.h1().copyWith(color: CpColors.cocoa),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 16),
                  OutlinedButton(
                    onPressed: () =>
                        ref.invalidate(publicVehicleProvider(vehicleId)),
                    child: const Text('Réessayer'),
                  ),
                ],
              ),
            ),
          ),
        );
      },
      data: (vehicle) => _DataView(
        vehicle: vehicle,
        fmt: _fmt,
        onReserveTap: () => _onReserveTap(context),
      ),
    );
  }
}

// ── Data view ────────────────────────────────────────────────────────────────

class _DataView extends StatefulWidget {
  final PublicVehicleDetail vehicle;
  final NumberFormat fmt;
  final VoidCallback onReserveTap;

  const _DataView({
    required this.vehicle,
    required this.fmt,
    required this.onReserveTap,
  });

  @override
  State<_DataView> createState() => _DataViewState();
}

class _DataViewState extends State<_DataView> {
  int _photoIndex = 0;

  @override
  Widget build(BuildContext context) {
    final v = widget.vehicle;
    final fmt = widget.fmt;

    return Scaffold(
      backgroundColor: CpColors.paper,
      body: SafeArea(
        bottom: false,
        child: CustomScrollView(
          slivers: [
            // ── Transparent app bar ───────────────────────
            SliverAppBar(
              backgroundColor: Colors.transparent,
              elevation: 0,
              leading: Padding(
                padding: const EdgeInsets.all(8),
                child: CircleAvatar(
                  backgroundColor: Colors.white,
                  radius: 20,
                  child: IconButton(
                    icon: const Icon(Icons.chevron_left, color: CpColors.cocoa),
                    onPressed: () => Navigator.of(context).maybePop(),
                    padding: EdgeInsets.zero,
                  ),
                ),
              ),
              floating: true,
            ),

            // ── Photo carousel ────────────────────────────
            SliverToBoxAdapter(
              child: SizedBox(
                height: 320,
                child: v.photos.isEmpty
                    ? Container(
                        color: CpColors.cream2,
                        child: const Center(
                          child: Icon(
                            Icons.directions_car,
                            size: 72,
                            color: CpColors.cocoa3,
                          ),
                        ),
                      )
                    : PageView.builder(
                        itemCount: v.photos.length,
                        onPageChanged: (i) =>
                            setState(() => _photoIndex = i),
                        itemBuilder: (context, index) {
                          final photo = v.photos[index];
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
                                      size: 72,
                                      color: CpColors.cocoa3,
                                    ),
                                  ),
                                ),
                              ),
                              // Slot label bottom-center
                              Positioned(
                                bottom: 38,
                                left: 0,
                                right: 0,
                                child: Center(
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: CpColors.cocoa
                                          .withValues(alpha: 0.72),
                                      borderRadius:
                                          BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      photo.slot,
                                      style: GoogleFonts.inter(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w500,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                              // Page indicator
                              Positioned(
                                bottom: 12,
                                right: 14,
                                child: Text(
                                  '${index + 1}/${v.photos.length}',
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
              ),
            ),

            // ── Page dots ─────────────────────────────────
            if (v.photos.length > 1)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.only(top: 10, bottom: 4),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: List.generate(v.photos.length, (i) {
                      return AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        margin: const EdgeInsets.symmetric(horizontal: 3),
                        width: i == _photoIndex ? 12 : 6,
                        height: 6,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(3),
                          color: i == _photoIndex
                              ? CpColors.cocoa
                              : CpColors.cocoa.withValues(alpha: 0.20),
                        ),
                      );
                    }),
                  ),
                ),
              ),

            // ── Main content ──────────────────────────────
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 20, 0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Badge + price row
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _SageBadge(label: 'Disponible'),
                        const Spacer(),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: [
                            Text(
                              '${fmt.format(v.dailyPriceFcfa)} F / jour',
                              style: CpTypography.monoPrice().copyWith(
                                fontSize: 14,
                                color: CpColors.cocoa,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),

                    // Title
                    Text(
                      '${v.year} ${v.make} ${v.model}',
                      style: GoogleFonts.bricolageGrotesque(
                        fontSize: 28,
                        fontWeight: FontWeight.w600,
                        color: CpColors.cocoa,
                        height: 1.1,
                        letterSpacing: 28 * -0.02,
                      ),
                    ),
                    const SizedBox(height: 4),

                    // Sub — pickup address
                    Text(
                      v.pickupAddress,
                      style: GoogleFonts.inter(
                        fontSize: 13,
                        color: CpColors.cocoa3,
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Host card
                    _HostCard(host: v.host),
                    const SizedBox(height: 16),

                    // Chauffeur banner
                    if (v.withDriverAvailable) ...[
                      _ChauffeurBanner(
                        hostFirstName: v.host.firstName,
                        driverDailyPriceFcfa: v.driverDailyPriceFcfa,
                        fmt: fmt,
                      ),
                      const SizedBox(height: 20),
                    ] else
                      const SizedBox(height: 4),

                    // Specs grid
                    _SpecsSection(vehicle: v, fmt: fmt),
                    const SizedBox(height: 24),

                    // Equipment chips
                    if (v.equipment.isNotEmpty) ...[
                      Text(
                        'Équipements',
                        style: CpTypography.title()
                            .copyWith(color: CpColors.cocoa),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: v.equipment
                            .map((e) => _EquipmentChip(label: e))
                            .toList(),
                      ),
                      const SizedBox(height: 24),
                    ],

                    // Rules
                    if (v.smokingForbidden || v.petsForbidden) ...[
                      Text(
                        'Règles',
                        style: CpTypography.title()
                            .copyWith(color: CpColors.cocoa),
                      ),
                      const SizedBox(height: 10),
                      if (v.smokingForbidden)
                        _RulesRow(
                          icon: Icons.smoke_free,
                          label: 'Fumeur interdit',
                        ),
                      if (v.petsForbidden)
                        _RulesRow(
                          icon: Icons.pets,
                          label: 'Animaux non acceptés',
                        ),
                      const SizedBox(height: 24),
                    ],

                    // Extra bottom padding so sticky CTA doesn't overlap
                    const SizedBox(height: 140),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: _StickyBottomCta(
        vehicle: widget.vehicle,
        fmt: widget.fmt,
        onReserveTap: widget.onReserveTap,
      ),
    );
  }
}

// ── Internal widgets ─────────────────────────────────────────────────────────

class _SageBadge extends StatelessWidget {
  final String label;
  const _SageBadge({required this.label});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: CpColors.sage,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: GoogleFonts.inter(
          fontSize: 12,
          fontWeight: FontWeight.w600,
          color: Colors.white,
          height: 1,
        ),
      ),
    );
  }
}

class _HostCard extends StatelessWidget {
  final PublicVehicleHost host;
  const _HostCard({required this.host});

  @override
  Widget build(BuildContext context) {
    final initial = host.firstName.isNotEmpty
        ? host.firstName[0].toUpperCase()
        : '?';

    return CpCard(
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          // Avatar
          SizedBox(
            width: 44,
            height: 44,
            child: host.photoUrl != null
                ? ClipOval(
                    child: Image.network(
                      host.photoUrl!,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) =>
                          _InitialAvatar(initial: initial),
                    ),
                  )
                : _InitialAvatar(initial: initial),
          ),
          const SizedBox(width: 12),

          // Host info
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'HÔTE',
                  style: GoogleFonts.inter(
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                    color: CpColors.cocoa3,
                    letterSpacing: 10 * 0.06,
                    height: 1.2,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  host.firstName,
                  style: GoogleFonts.bricolageGrotesque(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    color: CpColors.cocoa,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'Membre depuis ${host.memberSinceYear}',
                  style: GoogleFonts.inter(
                    fontSize: 12,
                    color: CpColors.cocoa3,
                  ),
                ),
              ],
            ),
          ),

          // Chevron (non-functional — Phase C/D)
          const Icon(Icons.chevron_right, color: CpColors.cocoa3, size: 20),
        ],
      ),
    );
  }
}

class _InitialAvatar extends StatelessWidget {
  final String initial;
  const _InitialAvatar({required this.initial});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 44,
      height: 44,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        color: CpColors.cocoa,
      ),
      child: Center(
        child: Text(
          initial,
          style: GoogleFonts.inter(
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: CpColors.cream,
          ),
        ),
      ),
    );
  }
}

class _ChauffeurBanner extends StatelessWidget {
  final String hostFirstName;
  final int? driverDailyPriceFcfa;
  final NumberFormat fmt;

  const _ChauffeurBanner({
    required this.hostFirstName,
    required this.driverDailyPriceFcfa,
    required this.fmt,
  });

  @override
  Widget build(BuildContext context) {
    const driverColor = Color(0xFF7A5A0F);
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: CpColors.mustard.withValues(alpha: 0.18),
        border: Border.all(
          color: CpColors.mustard.withValues(alpha: 0.35),
          width: 1,
        ),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(Icons.person, color: driverColor, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '$hostFirstName peut être votre chauffeur',
                  style: GoogleFonts.inter(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                    color: driverColor,
                  ),
                ),
                if (driverDailyPriceFcfa != null) ...[
                  const SizedBox(height: 2),
                  Text(
                    '+ ${fmt.format(driverDailyPriceFcfa!)} F / jour',
                    style: GoogleFonts.jetBrainsMono(
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      color: driverColor,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SpecsSection extends StatelessWidget {
  final PublicVehicleDetail vehicle;
  final NumberFormat fmt;

  const _SpecsSection({required this.vehicle, required this.fmt});

  @override
  Widget build(BuildContext context) {
    final v = vehicle;
    final specs = <_SpecEntry>[
      _SpecEntry(label: 'Carburant', value: v.fuelType, mono: false),
      _SpecEntry(label: 'Boîte', value: v.transmission, mono: false),
      _SpecEntry(label: 'Places', value: '${v.seats}', mono: false),
      _SpecEntry(
        label: 'Climatisation',
        value: v.acAvailable ? 'Oui' : 'Non',
        mono: false,
      ),
      _SpecEntry(
        label: 'Km inclus / j',
        value: '${fmt.format(v.kmIncludedPerDay)} km',
        mono: true,
      ),
      _SpecEntry(
        label: 'Tarif km supp',
        value: '${fmt.format(v.extraKmPriceFcfa)} F',
        mono: true,
      ),
      if (v.deliveryRadiusKm > 0)
        _SpecEntry(
          label: 'Livraison',
          value: '${v.deliveryRadiusKm} km',
          mono: true,
        ),
      _SpecEntry(label: 'Adresse remise', value: v.pickupAddress, mono: false),
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final halfWidth = (constraints.maxWidth - 12) / 2;
        return Wrap(
          spacing: 12,
          runSpacing: 12,
          children: specs.map((s) {
            // Pickup address takes full width
            final isFullWidth = s.label == 'Adresse remise';
            return SizedBox(
              width: isFullWidth ? constraints.maxWidth : halfWidth,
              child: _SpecTile(entry: s),
            );
          }).toList(),
        );
      },
    );
  }
}

class _SpecEntry {
  final String label;
  final String value;
  final bool mono;
  const _SpecEntry({
    required this.label,
    required this.value,
    required this.mono,
  });
}

class _SpecTile extends StatelessWidget {
  final _SpecEntry entry;
  const _SpecTile({required this.entry});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: CpColors.cocoa.withValues(alpha: 0.08),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            entry.label.toUpperCase(),
            style: GoogleFonts.inter(
              fontSize: 11.5,
              fontWeight: FontWeight.w500,
              color: CpColors.cocoa3,
              letterSpacing: 11.5 * 0.06,
              height: 1.3,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            entry.value,
            style: entry.mono
                ? GoogleFonts.jetBrainsMono(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: CpColors.cocoa,
                  )
                : GoogleFonts.inter(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: CpColors.cocoa,
                  ),
          ),
        ],
      ),
    );
  }
}

class _EquipmentChip extends StatelessWidget {
  final String label;
  const _EquipmentChip({required this.label});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: CpColors.cream2,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: GoogleFonts.inter(
          fontSize: 12,
          fontWeight: FontWeight.w500,
          color: CpColors.cocoa2,
        ),
      ),
    );
  }
}

class _RulesRow extends StatelessWidget {
  final IconData icon;
  final String label;
  const _RulesRow({required this.icon, required this.label});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Icon(icon, size: 18, color: CpColors.cocoa3),
          const SizedBox(width: 10),
          Text(
            label,
            style: GoogleFonts.inter(
              fontSize: 13.5,
              color: CpColors.cocoa2,
            ),
          ),
        ],
      ),
    );
  }
}

class _StickyBottomCta extends StatelessWidget {
  final PublicVehicleDetail vehicle;
  final NumberFormat fmt;
  final VoidCallback onReserveTap;

  const _StickyBottomCta({
    required this.vehicle,
    required this.fmt,
    required this.onReserveTap,
  });

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          border: Border(
            top: BorderSide(
              color: CpColors.cocoa.withValues(alpha: 0.10),
              width: 1,
            ),
          ),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            // Price column
            Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Total estimé',
                  style: GoogleFonts.inter(
                    fontSize: 11,
                    color: CpColors.cocoa3,
                  ),
                ),
                Text(
                  '${fmt.format(vehicle.dailyPriceFcfa)} F / jour',
                  style: GoogleFonts.bricolageGrotesque(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    color: CpColors.cocoa,
                  ),
                ),
              ],
            ),
            const SizedBox(width: 12),

            // Reserve button
            Expanded(
              flex: 2,
              child: ElevatedButton(
                onPressed: onReserveTap,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFC5532E), // cp-terra
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                  elevation: 0,
                ),
                child: Text(
                  'Réserver',
                  style: GoogleFonts.bricolageGrotesque(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
