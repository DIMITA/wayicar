import 'package:flutter/material.dart';
import '../../../core/theme/colors.dart';
import '../../../core/theme/spacing.dart';
import '../../../core/theme/typography.dart';
import '../../../shared/widgets/cp_button.dart';
import '../../../shared/widgets/cp_card.dart';
import '../../../shared/widgets/cp_chip.dart';
import '../../../shared/widgets/cp_progress_bar.dart';
import '../../../shared/widgets/cp_top_app_bar.dart';

/// Real-time trip tracking screen (per test.html "Suivi du Trajet en Direct").
///
/// No map SDK is bundled yet, so the map is a styled placeholder with simulated
/// vehicle/destination markers. Trip data is demo content — there is no trip
/// domain/provider layer at this stage.
class TripTrackingScreen extends StatelessWidget {
  const TripTrackingScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: CpColors.surface,
      appBar: const CpTopAppBar(),
      body: Stack(
        children: [
          // ── Map placeholder ─────────────────────────────────
          Positioned.fill(child: _MapPlaceholder()),
          // ── Floating top status (ETA + progress) ────────────
          Positioned(
            top: CpSpacing.stackGap,
            left: CpSpacing.containerMargin,
            right: CpSpacing.containerMargin,
            child: const _EtaStatusCard(),
          ),
          // ── Bottom trip info card ───────────────────────────
          Positioned(
            left: CpSpacing.containerMargin,
            right: CpSpacing.containerMargin,
            bottom: CpSpacing.containerMargin,
            child: const _TripInfoCard(),
          ),
        ],
      ),
    );
  }
}

class _MapPlaceholder extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      color: CpColors.surfaceContainer,
      child: Stack(
        children: [
          const Center(
            child:
                Icon(Icons.map_outlined, size: 96, color: CpColors.surfaceDim),
          ),
          // Vehicle marker
          const Align(
            alignment: Alignment(-0.2, -0.1),
            child: _Marker(
              icon: Icons.directions_car,
              label: 'Toyota Corolla • 2.4 km',
              background: CpColors.primary,
              foreground: CpColors.onPrimary,
            ),
          ),
          // Destination marker
          const Align(
            alignment: Alignment(0.45, 0.25),
            child: _Marker(
              icon: Icons.location_on,
              label: 'Plateau, Dakar',
              background: CpColors.tertiaryContainer,
              foreground: CpColors.onTertiaryContainer,
            ),
          ),
        ],
      ),
    );
  }
}

class _Marker extends StatelessWidget {
  const _Marker({
    required this.icon,
    required this.label,
    required this.background,
    required this.foreground,
  });

  final IconData icon;
  final String label;
  final Color background;
  final Color foreground;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: background,
            borderRadius: BorderRadius.circular(CpRadius.lg),
            border:
                Border.all(color: CpColors.surfaceContainerLowest, width: 2),
          ),
          child: Icon(icon, color: foreground, size: 20),
        ),
        const SizedBox(height: 4),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          decoration: BoxDecoration(
            color: CpColors.surfaceContainerLowest,
            borderRadius: BorderRadius.circular(CpRadius.lg),
            border: Border.all(color: CpColors.outlineVariant),
          ),
          child: Text(label,
              style: CpTypography.labelMd().copyWith(color: CpColors.primary),),
        ),
      ],
    );
  }
}

class _EtaStatusCard extends StatelessWidget {
  const _EtaStatusCard();

  @override
  Widget build(BuildContext context) {
    return CpCard(
      child: Row(
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('ARRIVÉE ESTIMÉE',
                  style: CpTypography.labelMd()
                      .copyWith(color: CpColors.secondary),),
              const SizedBox(height: 2),
              Text('14:45',
                  style: CpTypography.headlineMd()
                      .copyWith(color: CpColors.primary),),
            ],
          ),
          const Spacer(),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text('PROGRESSION',
                  style: CpTypography.labelMd()
                      .copyWith(color: CpColors.secondary),),
              const SizedBox(height: 6),
              SizedBox(
                width: 120,
                child: Row(
                  children: [
                    const Expanded(child: CpProgressBar(value: 0.65)),
                    const SizedBox(width: 8),
                    Text('65%',
                        style: CpTypography.labelSm()
                            .copyWith(color: CpColors.primary),),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TripInfoCard extends StatelessWidget {
  const _TripInfoCard();

  @override
  Widget build(BuildContext context) {
    return CpCard(
      padding: const EdgeInsets.all(CpSpacing.containerMargin),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Vehicle info
          Row(
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: CpColors.surfaceContainer,
                  borderRadius: BorderRadius.circular(CpRadius.xl),
                ),
                child: const Icon(Icons.directions_car,
                    color: CpColors.primary, size: 28,),
              ),
              const SizedBox(width: CpSpacing.inlineGap),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text('Toyota Corolla',
                            style: CpTypography.headlineMd().copyWith(
                                color: CpColors.onSurface, fontSize: 18,),),
                        const SizedBox(width: CpSpacing.base),
                        const CpChip(label: 'DK-1234-A'),
                      ],
                    ),
                    Text('Argent • 2022 Hybride • Climatisée',
                        style: CpTypography.bodySm()
                            .copyWith(color: CpColors.secondary),),
                  ],
                ),
              ),
            ],
          ),
          const Divider(height: 32, color: CpColors.surfaceVariant),
          // Host info + communication
          Row(
            children: [
              const CircleAvatar(
                radius: 24,
                backgroundColor: CpColors.primaryContainer,
                child: Icon(Icons.person, color: CpColors.onPrimaryContainer),
              ),
              const SizedBox(width: CpSpacing.inlineGap),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Amadou Fall',
                        style: CpTypography.bodyMd()
                            .copyWith(fontWeight: FontWeight.w700),),
                    Row(
                      children: [
                        const Icon(Icons.star,
                            size: 16, color: CpColors.primary,),
                        const SizedBox(width: 4),
                        Text('4.9 (124 trajets)',
                            style: CpTypography.labelMd()
                                .copyWith(color: CpColors.primary),),
                      ],
                    ),
                  ],
                ),
              ),
              CpIconButton(
                icon: Icons.call,
                onPressed: () {},
                background: CpColors.surfaceContainer,
                size: 48,
              ),
              const SizedBox(width: CpSpacing.base),
              CpIconButton(
                icon: Icons.chat,
                onPressed: () {},
                background: CpColors.primaryContainer,
                foreground: CpColors.onPrimaryContainer,
                size: 48,
              ),
            ],
          ),
          const SizedBox(height: CpSpacing.stackGap),
          // Primary action + emergency
          Row(
            children: [
              Expanded(
                child: CpButton(
                  label: 'Partager le trajet',
                  icon: Icons.share_location,
                  height: 56,
                  onPressed: () {},
                ),
              ),
              const SizedBox(width: CpSpacing.inlineGap),
              CpIconButton(
                icon: Icons.emergency,
                onPressed: () {},
                background: CpColors.error,
                foreground: CpColors.onError,
                size: 56,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
