import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../kyc/presentation/widgets/kyc_form_fields.dart';
import '../../domain/availability_forms.dart';
import '../../domain/field_errors.dart';
import '../../domain/vehicle_codes.dart';
import '../price_rules_controller.dart';
import 'vehicle_form_fields.dart';

/// Adds a seasonal rate or a promotion; true once saved.
Future<bool> showPriceRuleSheet(BuildContext context, String vehicleId, {DateTime? day}) async =>
    await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => PriceRuleSheet(vehicleId: vehicleId, initialDay: day),
    ) ??
    false;

class PriceRuleSheet extends ConsumerStatefulWidget {
  const PriceRuleSheet({super.key, required this.vehicleId, this.initialDay});

  final String vehicleId;
  final DateTime? initialDay;

  @override
  ConsumerState<PriceRuleSheet> createState() => _PriceRuleSheetState();
}

class _PriceRuleSheetState extends ConsumerState<PriceRuleSheet> {
  PriceRuleKind _kind = PriceRuleKind.seasonal;
  late DateTime? _start = widget.initialDay;
  late DateTime? _end = widget.initialDay;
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
