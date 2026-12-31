import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_body.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../data/api_vehicle_tools_repository.dart';
import '../../domain/vehicle_tools.dart';
import '../vehicle_tools_providers.dart';

/// Regular services of a vehicle, with reminders sent by the API (MFC-12I).
class ServicePlansScreen extends ConsumerWidget {
  const ServicePlansScreen({super.key, required this.vehicleId});

  final String vehicleId;

  static Widget _number(String label, TextEditingController controller) => AppTextField(
        label: label,
        controller: controller,
        keyboardType: TextInputType.number,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
      );

  static Widget _day(BuildContext context, String label, DateTime day, DateTime today, ValueChanged<DateTime> onPicked) =>
      SecondaryButton(
        label: '$label ${formatDay(day)}',
        onPressed: () async {
          final picked = await showDatePicker(
            context: context,
            initialDate: day,
            firstDate: DateTime(today.year - 10),
            lastDate: today,
          );
          if (picked != null) onPicked(picked);
        },
      );

  Future<void> _add(BuildContext context, WidgetRef ref) async {
    final repository = ref.read(vehicleToolsRepositoryProvider);
    final today = DateUtils.dateOnly(ref.read(clockProvider)());
    final label = TextEditingController();
    final months = TextEditingController();
    final km = TextEditingController();
    final lastKm = TextEditingController();
    var lastDone = today;
    final done = await showFormSheet(
      context,
      title: 'Nouvel entretien',
      confirmLabel: 'Planifier',
      fields: (setState) => [
        AppTextField(label: 'Entretien', controller: label, hint: 'Vidange', maxLength: 80),
        _number('Tous les combien de mois ?', months),
        _number('Tous les combien de kilomètres ?', km),
        _day(context, 'Dernière fois :', lastDone, today, (day) => setState(() => lastDone = day)),
        _number('Kilométrage ce jour-là (facultatif)', lastKm),
      ],
      onSubmit: () async {
        final everyMonths = int.tryParse(months.text);
        final everyKm = int.tryParse(km.text);
        if (everyMonths == null && everyKm == null) return 'Indiquez un intervalle en mois ou en kilomètres.';
        return failureOf(await repository.addServicePlan(
          vehicleId,
          label: label.text.trim(),
          lastDoneOn: lastDone,
          everyMonths: everyMonths,
          everyKm: everyKm,
          lastDoneKm: int.tryParse(lastKm.text),
        ));
      },
    );
    if (done) ref.invalidate(servicePlansProvider(vehicleId));
  }

  Future<void> _done(BuildContext context, WidgetRef ref, ServicePlan plan) async {
    final repository = ref.read(vehicleToolsRepositoryProvider);
    final today = DateUtils.dateOnly(ref.read(clockProvider)());
    final km = TextEditingController();
    var day = today;
    final done = await showFormSheet(
      context,
      title: '${plan.label} : entretien fait',
      confirmLabel: 'Enregistrer',
      fields: (setState) => [
        _day(context, 'Fait le', day, today, (picked) => setState(() => day = picked)),
        _number('Kilométrage (facultatif)', km),
      ],
      onSubmit: () async => failureOf(
        await repository.serviceDone(vehicleId, plan.id, doneOn: day, mileageKm: int.tryParse(km.text)),
      ),
    );
    if (done) ref.invalidate(servicePlansProvider(vehicleId));
  }

  Future<void> _delete(BuildContext context, WidgetRef ref, ServicePlan plan) async {
    final confirmed = await confirmAction(
      context,
      title: 'Supprimer « ${plan.label} » ?',
      message: 'Vous ne recevrez plus de rappel pour cet entretien.',
      confirmLabel: 'Supprimer',
      isDestructive: true,
    );
    if (!confirmed) return;
    final result = await ref.read(vehicleToolsRepositoryProvider).deleteServicePlan(vehicleId, plan.id);
    ref.invalidate(servicePlansProvider(vehicleId));
    if (context.mounted) showMessage(context, failureOf(result) ?? 'Entretien supprimé.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = servicePlansProvider(vehicleId);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Entretiens planifiés'),
      body: AsyncBody(
        value: ref.watch(provider),
        onRefresh: () async => ref.refresh(provider.future).then((_) {}, onError: (_) {}),
        builder: (plans) => [
          PrimaryButton(label: 'Planifier un entretien', onPressed: () => _add(context, ref)),
          AppSpacing.gap16,
          if (plans.isEmpty) const EmptyText('Vidange, pneus, freins : Wayicar vous prévient avant l’échéance.'),
          for (final plan in plans) ...[
            SectionCard(
              title: plan.label,
              trailing: StatusBadge(label: plan.state.label, tone: plan.state.tone),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(plan.dueLabel, style: context.textStyles.bodyMedium),
                  AppSpacing.gap12,
                  SecondaryButton(label: 'Entretien fait', onPressed: () => _done(context, ref, plan)),
                  GhostButton(label: 'Supprimer', onPressed: () => _delete(context, ref, plan)),
                ],
              ),
            ),
            AppSpacing.gap12,
          ],
        ],
      ),
    );
  }
}
