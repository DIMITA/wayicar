import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/models/status_tone.dart';
import '../../../core/utils/clock.dart';
import '../../../core/utils/date_formats.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/app_dropdown_field.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/section_card.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../vehicles/presentation/my_vehicles_controller.dart';
import '../data/api_owner_tools_repository.dart';
import '../domain/owner_tools.dart';
import 'owner_tools_providers.dart';

/// Promo codes of the owner (MFC-12E).
class PromoCodesScreen extends ConsumerWidget {
  const PromoCodesScreen({super.key});

  Future<void> _create(BuildContext context, WidgetRef ref) async {
    final repository = ref.read(ownerToolsRepositoryProvider);
    final today = DateUtils.dateOnly(ref.read(clockProvider)());
    final vehicles = ref.read(myVehiclesProvider).value ?? const [];
    final code = TextEditingController();
    final percent = TextEditingController();
    final uses = TextEditingController();
    var period = DateTimeRange(start: today, end: DateUtils.addDaysToDate(today, 30));
    var vehicleId = '';
    final created = await showFormSheet(
      context,
      title: 'Nouveau code promo',
      confirmLabel: 'Créer le code',
      fields: (setState) => [
        AppTextField(
          label: 'Code',
          controller: code,
          hint: 'ETE10',
          helperText: '4 à 20 lettres ou chiffres',
          textCapitalization: TextCapitalization.characters,
          maxLength: 20,
          inputFormatters: [FilteringTextInputFormatter.allow(RegExp('[A-Za-z0-9]'))],
        ),
        AppTextField(
          label: 'Réduction (%)',
          controller: percent,
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        ),
        AppTextField(
          label: 'Nombre d’utilisations (facultatif)',
          controller: uses,
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        ),
        AppDropdownField<String>(
          label: 'Véhicules concernés',
          value: vehicleId,
          items: {'': 'Tous mes véhicules', for (final vehicle in vehicles) vehicle.id: vehicle.title},
          onChanged: (id) => setState(() => vehicleId = id ?? ''),
        ),
        SecondaryButton(
          label: 'Valable ${formatPlannedPeriod(period.start, period.end)}',
          onPressed: () async {
            final picked = await showDateRangePicker(
              context: context,
              firstDate: today,
              lastDate: DateUtils.addDaysToDate(today, 365),
              initialDateRange: period,
            );
            if (picked != null) setState(() => period = picked);
          },
        ),
      ],
      onSubmit: () async {
        final discount = int.tryParse(percent.text);
        if (code.text.length < 4 || discount == null) return 'Indiquez un code et une réduction.';
        return failureOf(await repository.createPromoCode(
          code: code.text.toUpperCase(),
          discountPercent: discount,
          start: period.start,
          end: period.end,
          maxUses: int.tryParse(uses.text),
          vehicleId: vehicleId.isEmpty ? null : vehicleId,
        ));
      },
    );
    if (created) ref.invalidate(promoCodesProvider);
  }

  Future<void> _stop(BuildContext context, WidgetRef ref, PromoCode code) async {
    final confirmed = await confirmAction(
      context,
      title: 'Arrêter ${code.code} ?',
      message: 'Il ne pourra plus servir. Les réservations déjà faites gardent leur réduction.',
      confirmLabel: 'Arrêter le code',
      isDestructive: true,
    );
    if (!confirmed) return;
    final result = await ref.read(ownerToolsRepositoryProvider).disablePromoCode(code.id);
    if (!context.mounted) return;
    showMessage(context, failureOf(result) ?? 'Code arrêté.');
    ref.invalidate(promoCodesProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final now = ref.watch(clockProvider)();
    // Read ahead for the choice of the form.
    ref.watch(myVehiclesProvider);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Codes promo'),
      body: AsyncBody(
        value: ref.watch(promoCodesProvider),
        onRefresh: () async => ref.refresh(promoCodesProvider.future).then((_) {}, onError: (_) {}),
        builder: (codes) => [
          PrimaryButton(label: 'Créer un code', onPressed: () => _create(context, ref)),
          AppSpacing.gap16,
          if (codes.isEmpty) const EmptyText('Aucun code promo. La réduction est à votre charge.'),
          for (final code in codes) ...[
            _CodeCard(code: code, state: code.stateAt(now), onStop: () => _stop(context, ref, code)),
            AppSpacing.gap12,
          ],
        ],
      ),
    );
  }
}

class _CodeCard extends StatelessWidget {
  const _CodeCard({required this.code, required this.state, required this.onStop});

  final PromoCode code;
  final PromoCodeState state;
  final VoidCallback onStop;

  @override
  Widget build(BuildContext context) {
    final running = state == PromoCodeState.active || state == PromoCodeState.planned;
    final uses = code.maxUses == null ? '${code.uses} utilisations' : '${code.uses} utilisations sur ${code.maxUses}';
    return SectionCard(
      title: code.code,
      trailing: StatusBadge(label: state.label, tone: running ? StatusTone.success : StatusTone.neutral),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            '−${code.discountPercent} % ${formatPlannedPeriod(code.startDate, code.endDate)}\n$uses',
            style: context.textStyles.bodyMedium,
          ),
          if (running) ...[AppSpacing.gap12, SecondaryButton(label: 'Arrêter ce code', onPressed: onStop)],
        ],
      ),
    );
  }
}
