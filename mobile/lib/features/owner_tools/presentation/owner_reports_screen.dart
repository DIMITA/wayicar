import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/clock.dart';
import '../../../core/utils/date_formats.dart';
import '../../../shared/data/file_download.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/app_dropdown_field.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/section_card.dart';
import '../data/api_owner_tools_repository.dart';
import '../domain/owner_tools.dart';
import 'owner_tools_providers.dart';

/// Reports made on demand or sent on a schedule (MFC-12K).
class OwnerReportsScreen extends ConsumerWidget {
  const OwnerReportsScreen({super.key});

  Future<void> _new(BuildContext context, WidgetRef ref, {required bool scheduled}) async {
    final repository = ref.read(ownerToolsRepositoryProvider);
    final today = DateUtils.dateOnly(ref.read(clockProvider)());
    var type = ReportType.financial;
    var format = ReportFormat.pdf;
    var frequency = ReportFrequency.monthly;
    var period = DateTimeRange(start: DateTime(today.year, today.month), end: today);
    final done = await showFormSheet(
      context,
      title: scheduled ? 'Programmer un rapport' : 'Nouveau rapport',
      confirmLabel: scheduled ? 'Programmer' : 'Créer le rapport',
      fields: (setState) => [
        AppDropdownField<ReportType>(
          label: 'Contenu',
          value: type,
          items: {for (final value in ReportType.values) value: value.label},
          onChanged: (value) => setState(() => type = value ?? type),
        ),
        AppDropdownField<ReportFormat>(
          label: 'Format',
          value: format,
          items: {for (final value in ReportFormat.values) value: value.apiName},
          onChanged: (value) => setState(() => format = value ?? format),
        ),
        if (scheduled)
          AppDropdownField<ReportFrequency>(
            label: 'Fréquence',
            value: frequency,
            items: {for (final value in ReportFrequency.values) value: value.label},
            onChanged: (value) => setState(() => frequency = value ?? frequency),
          )
        else
          SecondaryButton(
            label: 'Période : ${formatPlannedPeriod(period.start, period.end)}',
            onPressed: () async {
              final picked = await showDateRangePicker(
                context: context,
                firstDate: DateTime(today.year - 3),
                lastDate: today,
                initialDateRange: period,
              );
              if (picked != null) setState(() => period = picked);
            },
          ),
      ],
      onSubmit: () async => failureOf(scheduled
          ? await repository.scheduleReport(type: type, format: format, frequency: frequency)
          : await repository.createReport(type: type, format: format, from: period.start, to: period.end)),
    );
    if (done) ref.invalidate(ownerReportsProvider);
  }

  Future<String> _download(WidgetRef ref, OwnerReport report) async => savedFileMessage(
        await ref.read(ownerToolsRepositoryProvider).reportFile(report.id),
        ref.read(fileSaverProvider),
      );

  Future<String?> _unschedule(WidgetRef ref, ReportSchedule schedule) async {
    final result = await ref.read(ownerToolsRepositoryProvider).deleteSchedule(schedule.id);
    ref.invalidate(ownerReportsProvider);
    return failureOf(result) ?? 'Envoi arrêté.';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        backgroundColor: context.tokens.surfaceMuted,
        appBar: const AppHeader(title: 'Rapports'),
        body: AsyncBody(
          value: ref.watch(ownerReportsProvider),
          onRefresh: () async => ref.refresh(ownerReportsProvider.future).then((_) {}, onError: (_) {}),
          builder: (data) {
            final (reports, schedules) = data;
            return [
              PrimaryButton(label: 'Créer un rapport', onPressed: () => _new(context, ref, scheduled: false)),
              AppSpacing.gap8,
              SecondaryButton(label: 'Programmer un envoi', onPressed: () => _new(context, ref, scheduled: true)),
              AppSpacing.gap24,
              if (reports.isEmpty) const EmptyText('Aucun rapport pour le moment.'),
              for (final report in reports) ...[
                SectionCard(
                  title: report.title,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text('${report.format} · ${formatDay(report.createdAt.toLocal())}', style: context.textStyles.bodySmall),
                      AppSpacing.gap12,
                      if (report.available)
                        ActionButton(label: 'Télécharger', onRun: () => _download(ref, report))
                      else
                        const Text('Ce fichier a expiré : créez un nouveau rapport.'),
                    ],
                  ),
                ),
                AppSpacing.gap12,
              ],
              if (schedules.isNotEmpty) ...[AppSpacing.gap12, const SectionLabel('Envois programmés')],
              for (final schedule in schedules) ...[
                SectionCard(
                  title: schedule.typeLabel,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        '${schedule.frequencyLabel}, en ${schedule.format}. Prochain envoi : ${formatDay(schedule.nextRunOn)}.',
                        style: context.textStyles.bodyMedium,
                      ),
                      AppSpacing.gap12,
                      ActionButton(label: 'Arrêter l’envoi', onRun: () => _unschedule(ref, schedule)),
                    ],
                  ),
                ),
                AppSpacing.gap12,
              ],
            ];
          },
        ),
      );
}
