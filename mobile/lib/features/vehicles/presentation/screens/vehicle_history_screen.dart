import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_records.dart';
import '../vehicle_history_provider.dart';

/// MFC-03I · every change of the listing, newest first.
class VehicleHistoryScreen extends ConsumerWidget {
  const VehicleHistoryScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final history = ref.watch(vehicleHistoryProvider(vehicleId));
    return Scaffold(
      appBar: const AppHeader(title: 'Historique'),
      body: switch (history) {
        AsyncValue(:final value?) when value.isEmpty =>
          Center(child: Text('Aucune modification pour le moment.', style: context.textStyles.bodyMedium)),
        AsyncValue(:final value?) => ListView.separated(
            padding: AppSpacing.screenPadding,
            itemCount: value.length,
            separatorBuilder: (_, _) => const Divider(),
            itemBuilder: (context, index) => _HistoryTile(entry: value[index]),
          ),
        AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(vehicleHistoryProvider(vehicleId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _HistoryTile extends StatelessWidget {
  const _HistoryTile({required this.entry});

  final VehicleHistoryEntry entry;

  @override
  Widget build(BuildContext context) {
    final occurredAt = entry.occurredAt;
    final details = [
      if (entry.fromStatus != null && entry.toStatus != null) '${entry.fromStatus!.label} → ${entry.toStatus!.label}',
      if (entry.changedFields.isNotEmpty) 'Champs : ${entry.changedFields.map((field) => missingFieldInfo(field).$1).join(', ')}',
      if (entry.comment case final comment? when comment.isNotEmpty) '« $comment »',
    ];
    final author = entry.byOwner ? 'Par vous' : 'Par Wayicar';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.s8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(entry.label, style: context.textStyles.labelLarge),
          AppSpacing.gap2,
          Text(
            [author, if (occurredAt != null) formatDateTime(occurredAt.toLocal())].join(' · '),
            style: context.textStyles.bodySmall,
          ),
          for (final line in details) ...[AppSpacing.gap4, Text(line, style: context.textStyles.bodyMedium)],
        ],
      ),
    );
  }
}
