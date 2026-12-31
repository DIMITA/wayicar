import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/clock.dart';
import '../../../core/utils/date_formats.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/outlined_tile.dart';
import '../domain/owner_tools.dart';
import 'owner_tools_providers.dart';

/// Every vehicle over one week (MFC-12F). A tap opens the calendar of the
/// vehicle, where periods are blocked.
class FleetCalendarScreen extends ConsumerStatefulWidget {
  const FleetCalendarScreen({super.key});

  @override
  ConsumerState<FleetCalendarScreen> createState() => _FleetCalendarScreenState();
}

class _FleetCalendarScreenState extends ConsumerState<FleetCalendarScreen> {
  late DateTime _from;

  @override
  void initState() {
    super.initState();
    final now = ref.read(clockProvider)();
    _from = DateTime(now.year, now.month, now.day);
  }

  void _move(int days) => setState(() => _from = DateTime(_from.year, _from.month, _from.day + days));

  @override
  Widget build(BuildContext context) {
    final provider = fleetCalendarProvider(_from);
    final last = DateTime(_from.year, _from.month, _from.day + 6);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Calendrier du parc'),
      body: Column(
        children: [
          Row(
            children: [
              IconButton(
                onPressed: () => _move(-7),
                tooltip: 'Semaine précédente',
                icon: const Icon(Icons.chevron_left),
              ),
              Expanded(
                child: Text(
                  formatCompactPeriod(_from, last),
                  textAlign: TextAlign.center,
                  style: context.textStyles.titleMedium,
                ),
              ),
              IconButton(
                onPressed: () => _move(7),
                tooltip: 'Semaine suivante',
                icon: const Icon(Icons.chevron_right),
              ),
            ],
          ),
          Expanded(
            child: AsyncBody(
              value: ref.watch(provider),
              onRefresh: () async => ref.refresh(provider.future).then((_) {}, onError: (_) {}),
              builder: (vehicles) => [
                if (vehicles.isEmpty) const EmptyText('Aucun véhicule dans le parc.'),
                for (final vehicle in vehicles) ...[_VehicleWeek(vehicle), AppSpacing.gap12],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _VehicleWeek extends StatelessWidget {
  const _VehicleWeek(this.vehicle);

  final FleetVehicle vehicle;

  @override
  Widget build(BuildContext context) => OutlinedTile(
        onTap: () => context.push(AppRoutes.vehicleCalendar(vehicle.vehicleId)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(vehicle.label, style: context.textStyles.titleMedium),
            Text(vehicle.plateNumber, style: context.textStyles.bodySmall),
            AppSpacing.gap8,
            if (vehicle.entries.isEmpty) Text('Libre toute la semaine', style: context.textStyles.bodyMedium),
            for (final entry in vehicle.entries)
              Text(
                switch (entry.endAt) {
                  final end? => '${entry.type.label} : ${formatTimedPeriod(entry.startAt.toLocal(), end.toLocal())}',
                  null => '${entry.type.label} depuis le ${formatDay(entry.startAt.toLocal())}',
                },
                style: context.textStyles.bodyMedium,
              ),
          ],
        ),
      );
}
