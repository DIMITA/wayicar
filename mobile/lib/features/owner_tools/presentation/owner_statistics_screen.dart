import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_radii.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/widgets/amount_row.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/async_states.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/section_card.dart';
import '../../../shared/widgets/segmented_tabs.dart';
import '../domain/owner_tools.dart';
import 'owner_tools_providers.dart';

/// « 12 % », « — » when there is nothing to measure.
String percentLabel(int? percent) => percent == null ? '—' : '$percent %';

String evolutionLabel(int? percent) => percent == null
    ? 'Pas de revenu sur la période précédente'
    : '${percent > 0 ? '+' : ''}$percent % par rapport à la période précédente';

/// Statistics and forecast (MFC-12G, 12J).
class OwnerStatisticsScreen extends ConsumerStatefulWidget {
  const OwnerStatisticsScreen({super.key});

  @override
  ConsumerState<OwnerStatisticsScreen> createState() => _OwnerStatisticsScreenState();
}

class _OwnerStatisticsScreenState extends ConsumerState<OwnerStatisticsScreen> {
  StatisticsPeriod _period = StatisticsPeriod.month;

  @override
  Widget build(BuildContext context) {
    final provider = ownerStatisticsProvider(_period);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Statistiques'),
      body: Column(
        children: [
          Padding(
            padding: AppSpacing.screenPadding,
            child: SegmentedTabs(
              tabs: [for (final period in StatisticsPeriod.values) (period, period.label)],
              selected: _period,
              onSelected: (period) => setState(() => _period = period),
            ),
          ),
          Expanded(
            child: AsyncBody(
              value: ref.watch(provider),
              onRefresh: () async => ref.refresh(provider.future).then((_) {}, onError: (_) {}),
              builder: (statistics) => [
                _Revenue(statistics),
                AppSpacing.gap16,
                _Activity(statistics),
                AppSpacing.gap16,
                const _Forecast(),
                AppSpacing.gap16,
                _Vehicles(statistics.vehicles),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Revenue extends StatelessWidget {
  const _Revenue(this.statistics);

  final OwnerStatistics statistics;

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'Revenu net',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(formatFcfa(statistics.net), style: context.textStyles.headlineSmall),
            AppSpacing.gap4,
            Text(evolutionLabel(statistics.evolutionPercent), style: context.textStyles.bodySmall),
            if (statistics.series.isNotEmpty) ...[AppSpacing.gap16, _Bars(statistics.series)],
            AppSpacing.gap12,
            AmountRow('Locations', formatFcfa(statistics.gross)),
            AmountRow('Commission', formatFcfa(-statistics.commission)),
            AmountRow('Frais', formatFcfa(-statistics.fees)),
          ],
        ),
      );
}

/// One bar per day, week or month, as the API groups them.
class _Bars extends StatelessWidget {
  const _Bars(this.series);

  final List<({String key, int net})> series;

  @override
  Widget build(BuildContext context) {
    final highest = series.map((point) => point.net).reduce(math.max);
    final best = series.firstWhere((point) => point.net == highest);
    return Semantics(
      label: highest <= 0
          ? 'Aucun revenu sur la période'
          : 'Revenu par période, au plus haut le ${best.key.split('-').reversed.join('/')} : ${formatFcfa(highest)}',
      child: SizedBox(
        height: AppSizes.revenueBarHeight,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            for (final point in series)
              Expanded(
                child: Container(
                  height: math.max(
                    highest <= 0 ? 0 : point.net / highest * AppSizes.revenueBarHeight,
                    AppSizes.focusBorderWidth,
                  ),
                  margin: EdgeInsets.symmetric(horizontal: series.length > 31 ? 0 : AppSizes.borderWidth),
                  decoration: BoxDecoration(
                    color: point.net > 0 ? context.colors.primary : context.tokens.divider,
                    borderRadius: AppRadii.borderBarre,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _Activity extends StatelessWidget {
  const _Activity(this.statistics);

  final OwnerStatistics statistics;

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'Activité',
        child: Column(
          children: [
            AmountRow('Demandes reçues', '${statistics.requested}'),
            AmountRow('Locations', '${statistics.rentals}'),
            AmountRow('Taux d’occupation', percentLabel(statistics.occupancyPercent)),
            AmountRow('Demandes acceptées', percentLabel(statistics.acceptancePercent)),
            AmountRow('Annulations de votre part', percentLabel(statistics.ownerCancellationPercent)),
            AmountRow(
              'Temps de réponse moyen',
              statistics.responseMinutes == null ? '—' : '${statistics.responseMinutes} min',
            ),
          ],
        ),
      );
}

class _Forecast extends ConsumerStatefulWidget {
  const _Forecast();

  @override
  ConsumerState<_Forecast> createState() => _ForecastState();
}

class _ForecastState extends ConsumerState<_Forecast> {
  int _days = 30;

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'Prévision',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SegmentedTabs(
              tabs: const [(30, '30 j'), (60, '60 j'), (90, '90 j')],
              selected: _days,
              onSelected: (days) => setState(() => _days = days),
            ),
            AppSpacing.gap12,
            switch (ref.watch(ownerForecastProvider(_days))) {
              AsyncValue(:final value?) => Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    AmountRow('Déjà réservé', formatFcfa(value.securedNet)),
                    AmountRow('Revenu net attendu', formatFcfa(value.expectedNet), emphasised: true),
                    AppSpacing.gap8,
                    Text(
                      value.reliable ? value.method : 'Estimation à prendre avec prudence : votre historique est court. ${value.method}',
                      style: context.textStyles.bodySmall,
                    ),
                  ],
                ),
              AsyncValue(hasError: true) => const Text('La prévision n’est pas disponible pour le moment.'),
              _ => const LoadingView(),
            },
          ],
        ),
      );
}

class _Vehicles extends StatelessWidget {
  const _Vehicles(this.vehicles);

  final List<VehicleFigures> vehicles;

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'Par véhicule',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (vehicles.isEmpty) const EmptyText('Aucun véhicule.'),
            for (final (index, vehicle) in vehicles.indexed) ...[
              if (index > 0) const Divider(height: AppSpacing.s24),
              Text(vehicle.label, style: context.textStyles.labelLarge),
              AmountRow('Revenu net', formatFcfa(vehicle.net)),
              AmountRow('Locations', '${vehicle.rentals}'),
              AmountRow('Occupation', percentLabel(vehicle.occupancyPercent)),
            ],
          ],
        ),
      );
}
