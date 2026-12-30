import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../kyc/presentation/widgets/kyc_form_fields.dart';
import '../vehicle_calendar_controller.dart';
import '../vehicle_catalog_controller.dart';

/// « Touchez un jour pour le bloquer ou fixer un prix spécial » (Figma 19).
enum DayAction { blocked, specialPrice }

class BlockDatesSheet extends ConsumerStatefulWidget {
  const BlockDatesSheet({super.key, required this.vehicleId, this.initialDay});

  final String vehicleId;
  final DateTime? initialDay;

  @override
  ConsumerState<BlockDatesSheet> createState() => _BlockDatesSheetState();
}

class _BlockDatesSheetState extends ConsumerState<BlockDatesSheet> {
  late DateTime? _first = widget.initialDay;
  late DateTime? _last = widget.initialDay;
  final _note = TextEditingController();
  AppFailure? _failure;
  bool _saving = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _block() async {
    final first = _first;
    final last = _last ?? _first;
    if (first == null || last == null) {
      setState(() => _failure = const AppFailure(code: 'VALIDATION_FAILED', message: 'Choisissez les dates à bloquer.'));
      return;
    }
    setState(() {
      _saving = true;
      _failure = null;
    });
    final failure =
        await ref.read(vehicleCalendarProvider(widget.vehicleId).notifier).block(first, last, note: _note.text);
    if (!mounted) return;
    if (failure == null) return Navigator.of(context).pop(DayAction.blocked);
    setState(() {
      _saving = false;
      _failure = failure;
    });
  }

  @override
  Widget build(BuildContext context) {
    final today = ref.read(vehicleCalendarProvider(widget.vehicleId).notifier).today;
    final horizon = today.add(Duration(days: ref.read(catalogOrFallbackProvider).limits.calendarHorizonDays));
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
              Text('Bloquer des dates', style: context.textStyles.titleMedium),
              AppSpacing.gap4,
              Text('Le véhicule ne sera pas réservable ces jours-là, de 0 h à minuit.', style: context.textStyles.bodySmall),
              AppSpacing.gap16,
              KycDateField(
                label: 'Du',
                value: _first,
                firstDate: today,
                lastDate: horizon,
                onChanged: (date) => setState(() {
                  _first = date;
                  if (_last == null || _last!.isBefore(date)) _last = date;
                }),
              ),
              AppSpacing.gap16,
              KycDateField(
                label: 'Au (inclus)',
                value: _last,
                firstDate: _first ?? today,
                lastDate: horizon,
                onChanged: (date) => setState(() => _last = date),
              ),
              AppSpacing.gap16,
              AppTextField(label: 'Note (facultatif)', controller: _note, hint: 'Voyage, usage personnel…', maxLength: 255),
              if (_failure case final failure?) ...[AppSpacing.gap8, FailureMessage(failure.message)],
              AppSpacing.gap16,
              PrimaryButton(label: 'Bloquer ces dates', isLoading: _saving, onPressed: _block),
              if (widget.initialDay != null) ...[
                AppSpacing.gap8,
                SecondaryButton(
                  label: 'Fixer un prix spécial',
                  onPressed: _saving ? null : () => Navigator.of(context).pop(DayAction.specialPrice),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
