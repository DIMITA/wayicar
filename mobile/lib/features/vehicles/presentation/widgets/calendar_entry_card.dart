import 'package:flutter/material.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/vehicle_calendar.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_time.dart';

const calendarEntryTones = {
  CalendarEntryType.reserved: StatusTone.success,
  CalendarEntryType.blocked: StatusTone.neutral,
  CalendarEntryType.maintenance: StatusTone.info,
};

/// What fills the month, under the calendar: not drawn in Figma.
class CalendarEntryCard extends StatelessWidget {
  const CalendarEntryCard({
    super.key,
    required this.entry,
    required this.timezone,
    required this.onUnblock,
    required this.onOpenMaintenance,
  });

  final CalendarEntry entry;
  final String timezone;
  final VoidCallback onUnblock;
  final VoidCallback onOpenMaintenance;

  @override
  Widget build(BuildContext context) {
    final first = localDateOf(entry.startAt, timezone);
    final end = entry.endAt;
    // The end is excluded: the last day is the one before the end instant.
    final last = end == null ? null : localDateOf(end.subtract(const Duration(minutes: 1)), timezone);
    final period = last == null
        ? 'Depuis le ${formatDay(first)}, sans date de fin'
        : first == last
            ? 'Le ${formatDay(first)}'
            : 'Du ${formatDay(first)} au ${formatDay(last)}';
    final title = entry.maintenanceType?.label ?? entry.type.label;
    return SectionCard(
      title: title,
      trailing: StatusBadge(label: entry.type.label, tone: calendarEntryTones[entry.type]!),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(period, style: context.textStyles.bodyMedium),
          if (entry.note case final note? when note.isNotEmpty) ...[
            AppSpacing.gap4,
            Text(note, style: context.textStyles.bodySmall),
          ],
          if (entry.type == CalendarEntryType.blocked)
            TextButton(onPressed: onUnblock, child: const Text('Lever le blocage')),
          if (entry.type == CalendarEntryType.maintenance)
            TextButton(onPressed: onOpenMaintenance, child: const Text('Voir l’intervention')),
        ],
      ),
    );
  }
}
