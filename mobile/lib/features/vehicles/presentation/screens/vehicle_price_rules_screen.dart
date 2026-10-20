import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../kyc/domain/kyc_document.dart' show parseApiDate;
import '../../../kyc/presentation/widgets/kyc_form_fields.dart';
import '../../domain/availability_forms.dart';
import '../../domain/field_errors.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_records.dart';
import '../price_rules_controller.dart';
import '../vehicle_catalog_controller.dart';
import '../vehicle_controller.dart';
import '../widgets/vehicle_form_fields.dart';

/// MFC-03E · seasonal rates, promotions and a quote simulation.
class VehiclePriceRulesScreen extends ConsumerWidget {
  const VehiclePriceRulesScreen({super.key, required this.vehicleId});

  final String vehicleId;

  Future<void> _add(BuildContext context) async {
    final added = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _RuleSheet(vehicleId: vehicleId),
    );
    if ((added ?? false) && context.mounted) showMessage(context, 'Règle tarifaire ajoutée.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final rules = ref.watch(priceRulesProvider(vehicleId));

    Future<void> delete(PriceRule rule) async {
      final confirmed = await confirmAction(
        context,
        title: 'Supprimer cette règle ?',
        message: 'Les réservations déjà confirmées gardent leur prix.',
        confirmLabel: 'Supprimer',
        isDestructive: true,
      );
      if (!confirmed) return;
      final failure = await ref.read(priceRulesProvider(vehicleId).notifier).delete(rule.id);
      if (context.mounted) showMessage(context, failure?.message ?? 'Règle supprimée.');
    }

    return Scaffold(
      appBar: const AppHeader(title: 'Tarifs saisonniers et promotions'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s32),
        children: [
          const InfoNote('Un tarif saisonnier remplace votre prix journalier sur ses dates. Une promotion le réduit. '
              'Une seule règle de chaque type par période.'),
          AppSpacing.gap16,
          switch (rules) {
            AsyncValue(:final value?) when value.isEmpty =>
              Text('Aucune règle pour le moment.', style: context.textStyles.bodyMedium),
            AsyncValue(:final value?) => Column(
                children: [
                  for (final rule in value) ...[_RuleCard(rule: rule, onDelete: () => delete(rule)), AppSpacing.gap12],
                ],
              ),
            AsyncValue(:final error?) => ErrorView(
                message: error is AppFailure ? error.message : AppFailure.unknownMessage,
                onRetry: () => ref.invalidate(priceRulesProvider(vehicleId)),
              ),
            _ => const LoadingView(),
          },
          AppSpacing.gap16,
          PrimaryButton(label: 'Ajouter une règle', onPressed: () => _add(context)),
          AppSpacing.gap24,
          _QuoteSimulator(vehicleId: vehicleId),
        ],
      ),
    );
  }
}

class _RuleCard extends StatelessWidget {
  const _RuleCard({required this.rule, required this.onDelete});

  final PriceRule rule;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final start = parseApiDate(rule.startDate);
    final end = parseApiDate(rule.endDate);
    final value = switch (rule.kind) {
      PriceRuleKind.seasonal => rule.dailyPrice == null ? '' : '${formatFcfa(rule.dailyPrice!)} / jour',
      PriceRuleKind.promotion => rule.discountPercent == null ? '' : '−${rule.discountPercent} %',
    };
    return SectionCard(
      title: rule.label?.isNotEmpty ?? false ? rule.label : rule.kind.label,
      trailing: StatusBadge(label: rule.status.label, tone: rule.status.tone),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('${rule.kind.label} · $value', style: context.textStyles.bodyMedium),
          if (start != null && end != null) ...[
            AppSpacing.gap4,
            Text('Du ${formatDay(start)} au ${formatDay(end)}', style: context.textStyles.bodySmall),
          ],
          if (rule.status == PriceRuleStatus.suspended) ...[
            AppSpacing.gap4,
            Text('Désactivée par l’équipe Wayicar.', style: context.textStyles.bodySmall),
          ],
          TextButton(onPressed: onDelete, child: const Text('Supprimer')),
        ],
      ),
    );
  }
}

class _RuleSheet extends ConsumerStatefulWidget {
  const _RuleSheet({required this.vehicleId});

  final String vehicleId;

  @override
  ConsumerState<_RuleSheet> createState() => _RuleSheetState();
}

class _RuleSheetState extends ConsumerState<_RuleSheet> {
  PriceRuleKind _kind = PriceRuleKind.seasonal;
  DateTime? _start;
  DateTime? _end;
  final _label = TextEditingController();
  final _price = TextEditingController();
  final _percent = TextEditingController();
  Map<String, String> _errors = const {};
  AppFailure? _failure;
  bool _saving = false;

  @override
  void dispose() {
    _label.dispose();
    _price.dispose();
    _percent.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _failure = null;
      _errors = const {};
    });
    final failure = await ref.read(priceRulesProvider(widget.vehicleId).notifier).create(PriceRuleDraft(
          kind: _kind,
          startDate: _start,
          endDate: _end,
          dailyPrice: _price.text,
          discountPercent: _percent.text,
          label: _label.text,
        ));
    if (!mounted) return;
    if (failure == null) return Navigator.of(context).pop(true);
    setState(() {
      _saving = false;
      if (failure is FieldErrors) {
        _errors = failure.fields;
      } else {
        _failure = failure;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final today = dateOnly(ref.read(clockProvider)());
    final lastDay = DateTime(today.year + 2, today.month, today.day);
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          AppSpacing.screenMargin,
          0,
          AppSpacing.screenMargin,
          AppSpacing.s16 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Ajouter une règle', style: context.textStyles.titleMedium),
              AppSpacing.gap16,
              Wrap(
                spacing: AppSpacing.s8,
                children: [
                  for (final kind in PriceRuleKind.values)
                    SelectableChip(label: kind.label, selected: kind == _kind, onTap: () => setState(() => _kind = kind)),
                ],
              ),
              AppSpacing.gap16,
              AppTextField(label: 'Nom (facultatif)', controller: _label, hint: 'Fêtes de fin d’année', errorText: _errors['label']),
              AppSpacing.gap16,
              KycDateField(
                label: 'Du',
                value: _start,
                firstDate: today,
                lastDate: lastDay,
                errorText: _errors['startDate'],
                onChanged: (date) => setState(() => _start = date),
              ),
              AppSpacing.gap16,
              KycDateField(
                label: 'Au (inclus)',
                value: _end,
                firstDate: _start ?? today,
                lastDate: lastDay,
                errorText: _errors['endDate'],
                onChanged: (date) => setState(() => _end = date),
              ),
              AppSpacing.gap16,
              if (_kind == PriceRuleKind.seasonal)
                AppTextField(
                  label: 'Prix par jour sur la période',
                  controller: _price,
                  keyboardType: TextInputType.number,
                  errorText: _errors['dailyPrice'],
                  suffix: const FieldUnit('FCFA'),
                )
              else
                AppTextField(
                  label: 'Réduction',
                  controller: _percent,
                  keyboardType: TextInputType.number,
                  errorText: _errors['discountPercent'],
                  suffix: const FieldUnit('%'),
                ),
              if (_failure case final failure?) ...[AppSpacing.gap8, FailureMessage(failure.message)],
              AppSpacing.gap16,
              PrimaryButton(label: 'Enregistrer la règle', isLoading: _saving, onPressed: _save),
            ],
          ),
        ),
      ),
    );
  }
}

/// Server quote: what a renter would pay on given dates, rules included.
class _QuoteSimulator extends ConsumerStatefulWidget {
  const _QuoteSimulator({required this.vehicleId});

  final String vehicleId;

  @override
  ConsumerState<_QuoteSimulator> createState() => _QuoteSimulatorState();
}

class _QuoteSimulatorState extends ConsumerState<_QuoteSimulator> {
  DateTime? _pickUp;
  DateTime? _return;
  final Set<String> _options = {};

  Future<void> _simulate() async {
    final pickUp = _pickUp;
    final returnDay = _return;
    if (pickUp == null || returnDay == null) return showMessage(context, 'Choisissez les dates de départ et de retour.');
    final failure = await ref
        .read(quoteSimulationProvider(widget.vehicleId).notifier)
        .simulate(pickUp, returnDay, options: _options.toList());
    if (failure != null && mounted) showMessage(context, failure.message);
  }

  @override
  Widget build(BuildContext context) {
    final quote = ref.watch(quoteSimulationProvider(widget.vehicleId));
    final options = ref.watch(vehicleProvider(widget.vehicleId)).value?.options ?? const [];
    final today = dateOnly(ref.read(clockProvider)());
    final lastDay = today.add(Duration(days: ref.watch(catalogOrFallbackProvider).limits.calendarHorizonDays));
    return SectionCard(
      title: 'Simuler un prix',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: KycDateField(
                  label: 'Départ',
                  value: _pickUp,
                  firstDate: today,
                  lastDate: lastDay,
                  onChanged: (date) => setState(() => _pickUp = date),
                ),
              ),
              AppSpacing.gap12,
              Expanded(
                child: KycDateField(
                  label: 'Retour',
                  value: _return,
                  firstDate: _pickUp ?? today,
                  lastDate: lastDay,
                  onChanged: (date) => setState(() => _return = date),
                ),
              ),
            ],
          ),
          if (options.isNotEmpty) ...[
            AppSpacing.gap12,
            Wrap(
              spacing: AppSpacing.s8,
              runSpacing: AppSpacing.s8,
              children: [
                for (final option in options)
                  SelectableChip(
                    label: optionLabel(option.code),
                    selected: _options.contains(option.code),
                    onTap: () => setState(() => _options.contains(option.code) ? _options.remove(option.code) : _options.add(option.code)),
                  ),
              ],
            ),
          ],
          AppSpacing.gap12,
          SecondaryButton(label: 'Simuler le prix', isLoading: quote?.isLoading ?? false, onPressed: _simulate),
          if (quote?.value case final value?) ...[AppSpacing.gap12, _QuoteBreakdown(quote: value)],
        ],
      ),
    );
  }
}

class _QuoteBreakdown extends StatelessWidget {
  const _QuoteBreakdown({required this.quote});

  final VehicleQuote quote;

  @override
  Widget build(BuildContext context) {
    final lines = [
      ('${quote.days} jour${quote.days > 1 ? 's' : ''}', quote.baseAmount),
      if (quote.promotionDiscount > 0) ('Promotion', -quote.promotionDiscount),
      if (quote.longDurationDiscount > 0) ('Réduction longue durée (${quote.longDurationDiscountPercent} %)', -quote.longDurationDiscount),
      for (final option in quote.options) (optionLabel(option.code), option.amount),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (label, amount) in lines)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: AppSpacing.s2),
            child: Row(
              children: [
                Expanded(child: Text(label, style: context.textStyles.bodyMedium)),
                Text(formatFcfa(amount), style: context.textStyles.bodyMedium),
              ],
            ),
          ),
        const Divider(),
        Row(
          children: [
            Expanded(child: Text('Total', style: context.textStyles.labelLarge)),
            Text(formatFcfa(quote.totalAmount), style: context.tokens.price),
          ],
        ),
        if (quote.includedKm != null) Text('${quote.includedKm} km inclus', style: context.textStyles.bodySmall),
        Text('Hors frais de service.', style: context.textStyles.bodySmall),
        if (!quote.available)
          for (final reason in quote.unavailableReasons) Text(unavailableReasonLabel(reason), style: context.textStyles.bodySmall),
      ],
    );
  }
}
