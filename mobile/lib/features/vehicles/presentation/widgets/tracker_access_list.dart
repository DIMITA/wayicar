import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/vehicle_tools.dart';
import '../vehicle_tools_providers.dart';

class TrackerAccessList extends StatelessWidget {
  const TrackerAccessList(this.accesses, {super.key});

  final List<TrackerAccess> accesses;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final access in accesses)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
              child: Text(
                '${formatDateTime(access.occurredAt.toLocal())} · ${access.byStaff ? 'Wayicar' : 'Propriétaire'}\n'
                '${access.purposeLabel}',
                style: context.textStyles.bodyMedium,
              ),
            ),
        ],
      );
}

/// What a renter and an owner see of the tracker during a rental (WF-38).
class BookingTrackerCard extends ConsumerWidget {
  const BookingTrackerCard({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) => SectionCard(
        title: 'Traceur du véhicule',
        child: switch (ref.watch(bookingTrackerProvider(bookingId))) {
          AsyncValue(value: final accesses?) when accesses.isNotEmpty => TrackerAccessList(accesses),
          AsyncValue(hasValue: true) =>
            Text('La position n’a pas été consultée.', style: context.textStyles.bodyMedium),
          AsyncValue(hasError: true) =>
            Text('Les consultations ne sont pas disponibles pour le moment.', style: context.textStyles.bodyMedium),
          _ => Text('Chargement…', style: context.textStyles.bodyMedium),
        },
      );
}
