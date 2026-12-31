import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/data/file_download.dart';
import '../../../../shared/media/photo_capture.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_dropdown_field.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../kyc/presentation/widgets/kyc_form_fields.dart';
import '../../../profile/data/photo_picker.dart' show PhotoSource;
import '../../../profile/presentation/widgets/photo_source_sheet.dart';
import '../../data/vehicle_providers.dart';
import '../../domain/field_errors.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_records.dart';
import '../../domain/vehicle_time.dart';
import '../maintenance_controller.dart';
import '../vehicle_controller.dart';
import '../vehicle_catalog_controller.dart';

String _impactMessage(String done, int impacted) => impacted == 0
    ? done
    : '$done $impacted réservation${impacted > 1 ? 's sont concernées' : ' est concernée'} : '
        'Wayicar prévient ${impacted > 1 ? 'les locataires' : 'le locataire'}.';

/// MFC-03H · maintenance and incidents.
class VehicleMaintenanceScreen extends ConsumerWidget {
  const VehicleMaintenanceScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final maintenances = ref.watch(maintenancesProvider(vehicleId));
    final controller = ref.read(maintenancesProvider(vehicleId).notifier);
    final timezone = ref.watch(vehicleTimezoneProvider(vehicleId));
    final horizon = Duration(days: ref.watch(catalogOrFallbackProvider).limits.calendarHorizonDays);

    Future<void> declare() async {
      final message = await showModalBottomSheet<String>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (_) => _DeclareSheet(vehicleId: vehicleId, timezone: timezone),
      );
      if (message != null && context.mounted) showMessage(context, message);
    }

    Future<void> extend(Maintenance maintenance) async {
      final today = localDateOf(ref.read(clockProvider)(), timezone);
      final current = maintenance.endAt == null ? today : localDateOf(maintenance.endAt!, timezone);
      final picked = await showDatePicker(
        context: context,
        initialDate: current.isBefore(today) ? today : current,
        firstDate: today,
        lastDate: today.add(horizon),
        helpText: 'Nouvelle date de fin (incluse)',
        cancelText: 'Annuler',
        confirmText: 'Prolonger',
      );
      if (picked == null) return;
      final endAt = localMidnightUtc(DateTime(picked.year, picked.month, picked.day + 1), timezone);
      final outcome = await controller.extend(maintenance.id, endAt);
      if (context.mounted) {
        showMessage(context, outcome.failure?.message ?? _impactMessage('Intervention prolongée.', outcome.impactedBookings));
      }
    }

    Future<void> resolve(Maintenance maintenance) async {
      final text = await showDialog<String>(context: context, builder: (_) => const _ResolutionDialog());
      if (text == null) return;
      final failure = await controller.resolve(maintenance.id, text);
      if (context.mounted) showMessage(context, failure?.message ?? 'Résolution enregistrée.');
    }

    Future<void> close(Maintenance maintenance) async {
      final confirmed = await confirmAction(
        context,
        title: 'Clôturer l’intervention ?',
        message: 'Le véhicule redeviendra réservable sur cette période.',
        confirmLabel: 'Clôturer',
      );
      if (!confirmed) return;
      final failure = await controller.close(maintenance.id);
      if (context.mounted) showMessage(context, failure?.message ?? 'Intervention close : le véhicule est de nouveau disponible.');
    }

    Future<void> editCosts(Maintenance maintenance) async {
      final saved = await showModalBottomSheet<bool>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (_) => _CostsSheet(vehicleId: vehicleId, maintenance: maintenance),
      );
      if ((saved ?? false) && context.mounted) showMessage(context, 'Coûts enregistrés.');
    }

    Future<void> addInvoice(Maintenance maintenance) async {
      final source = await showPhotoSourceSheet(context);
      if (source == null) return;
      final outcome = await controller.addInvoice(
        maintenance.id,
        source == PhotoSource.camera ? CaptureSource.camera : CaptureSource.gallery,
      );
      if (outcome == null || !context.mounted) return;
      showMessage(context, outcome.failure?.message ?? 'Facture enregistrée.');
    }

    Future<void> downloadInvoice(Maintenance maintenance) async {
      final message = await savedFileMessage(
        await ref.read(vehicleRepositoryProvider).maintenanceInvoice(vehicleId, maintenance.id),
        ref.read(fileSaverProvider),
      );
      if (context.mounted) showMessage(context, message);
    }

    return Scaffold(
      appBar: const AppHeader(title: 'Maintenances et incidents'),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s32),
        children: [
          const InfoNote('Une intervention bloque le calendrier jusqu’à sa clôture. '
              'Un accident ou un rappel constructeur est clôturé par l’équipe Wayicar.'),
          AppSpacing.gap16,
          PrimaryButton(label: 'Déclarer une intervention', onPressed: declare),
          AppSpacing.gap24,
          switch (maintenances) {
            AsyncValue(:final value?) when value.isEmpty =>
              Text('Aucune intervention déclarée.', style: context.textStyles.bodyMedium),
            AsyncValue(:final value?) => Column(
                children: [
                  for (final maintenance in value) ...[
                    _MaintenanceCard(
                      maintenance: maintenance,
                      timezone: timezone,
                      onExtend: () => extend(maintenance),
                      onResolve: () => resolve(maintenance),
                      onClose: () => close(maintenance),
                      onCosts: () => editCosts(maintenance),
                      onAddInvoice: () => addInvoice(maintenance),
                      onInvoice: () => downloadInvoice(maintenance),
                    ),
                    AppSpacing.gap12,
                  ],
                ],
              ),
            AsyncValue(:final error?) => ErrorView(
                message: error is AppFailure ? error.message : AppFailure.unknownMessage,
                onRetry: () => ref.invalidate(maintenancesProvider(vehicleId)),
              ),
            _ => const LoadingView(),
          },
        ],
      ),
    );
  }
}

class _MaintenanceCard extends StatelessWidget {
  const _MaintenanceCard({
    required this.maintenance,
    required this.timezone,
    required this.onExtend,
    required this.onResolve,
    required this.onClose,
    required this.onCosts,
    required this.onAddInvoice,
    required this.onInvoice,
  });

  final Maintenance maintenance;
  final String timezone;
  final VoidCallback onExtend;
  final VoidCallback onResolve;
  final VoidCallback onClose;
  final VoidCallback onCosts;
  final VoidCallback onAddInvoice;
  final VoidCallback onInvoice;

  @override
  Widget build(BuildContext context) {
    final start = formatDateTime(wallClock(maintenance.startAt, timezone));
    final end = maintenance.endAt;
    final period = end == null ? 'Depuis le $start, sans date de fin' : 'Du $start au ${formatDateTime(wallClock(end, timezone))}';
    return SectionCard(
      title: maintenance.type.label,
      trailing: StatusBadge(label: maintenance.status.label, tone: maintenance.status.tone),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(period, style: context.textStyles.bodySmall),
          if (maintenance.description case final description? when description.isNotEmpty) ...[
            AppSpacing.gap4,
            Text(description, style: context.textStyles.bodyMedium),
          ],
          if (maintenance.resolution case final resolution? when resolution.isNotEmpty) ...[
            AppSpacing.gap4,
            Text('Résolution : $resolution', style: context.textStyles.bodyMedium),
          ],
          if (maintenance.critical && !maintenance.isClosed) ...[
            AppSpacing.gap4,
            Text('Clôture par l’équipe Wayicar après vérification.', style: context.textStyles.bodySmall),
          ],
          if (maintenance.cost case final cost?) AmountRow('Coût', formatFcfa(cost)),
          if (maintenance.provider case final provider?) AmountRow('Garage', provider),
          if (maintenance.mileageKm case final km?) AmountRow('Kilométrage', '${formatThousands(km)} km'),
          Wrap(
            children: [
              if (maintenance.canExtend) TextButton(onPressed: onExtend, child: const Text('Prolonger')),
              if (maintenance.canResolve) TextButton(onPressed: onResolve, child: const Text('Indiquer la résolution')),
              if (maintenance.canClose) TextButton(onPressed: onClose, child: const Text('Clôturer')),
              TextButton(onPressed: onCosts, child: const Text('Noter les coûts')),
              TextButton(
                onPressed: onAddInvoice,
                child: Text(maintenance.hasInvoice ? 'Remplacer la facture' : 'Ajouter la facture'),
              ),
              if (maintenance.hasInvoice) TextButton(onPressed: onInvoice, child: const Text('Télécharger la facture')),
            ],
          ),
        ],
      ),
    );
  }
}

/// What the intervention cost, for the results of the vehicle (MFC-12I).
class _CostsSheet extends ConsumerStatefulWidget {
  const _CostsSheet({required this.vehicleId, required this.maintenance});

  final String vehicleId;
  final Maintenance maintenance;

  @override
  ConsumerState<_CostsSheet> createState() => _CostsSheetState();
}

class _CostsSheetState extends ConsumerState<_CostsSheet> {
  late final _cost = TextEditingController(text: widget.maintenance.cost?.toString());
  late final _provider = TextEditingController(text: widget.maintenance.provider);
  late final _mileage = TextEditingController(text: widget.maintenance.mileageKm?.toString());
  AppFailure? _failure;
  bool _saving = false;

  @override
  void dispose() {
    _cost.dispose();
    _provider.dispose();
    _mileage.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _failure = null;
    });
    final failure = await ref.read(maintenancesProvider(widget.vehicleId).notifier).saveCosts(
          widget.maintenance.id,
          cost: int.tryParse(_cost.text),
          provider: _provider.text,
          mileageKm: int.tryParse(_mileage.text),
        );
    if (!mounted) return;
    if (failure == null) return Navigator.of(context).pop(true);
    setState(() {
      _saving = false;
      _failure = failure;
    });
  }

  @override
  Widget build(BuildContext context) => SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(
            AppSpacing.screenMargin,
            0,
            AppSpacing.screenMargin,
            AppSpacing.s16 + MediaQuery.viewInsetsOf(context).bottom,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Coûts de l’intervention', style: context.textStyles.titleMedium),
              AppSpacing.gap16,
              AppTextField(
                label: 'Coût (FCFA)',
                controller: _cost,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              ),
              AppSpacing.gap16,
              AppTextField(label: 'Garage', controller: _provider, maxLength: 120),
              AppSpacing.gap16,
              AppTextField(
                label: 'Kilométrage',
                controller: _mileage,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              ),
              if (_failure case final failure?) ...[AppSpacing.gap8, FailureMessage(failure.message)],
              AppSpacing.gap16,
              PrimaryButton(label: 'Enregistrer les coûts', isLoading: _saving, onPressed: _save),
            ],
          ),
        ),
      );
}

class _ResolutionDialog extends StatefulWidget {
  const _ResolutionDialog();

  @override
  State<_ResolutionDialog> createState() => _ResolutionDialogState();
}

class _ResolutionDialogState extends State<_ResolutionDialog> {
  final _text = TextEditingController();

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: const Text('Résolution'),
        content: AppTextField(
          label: 'Qu’avez-vous fait ?',
          controller: _text,
          hint: 'Vidange faite, pièce changée…',
          maxLines: 4,
          minLines: 2,
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Annuler')),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: Size.zero),
            onPressed: () => Navigator.of(context).pop(_text.text),
            child: const Text('Enregistrer'),
          ),
        ],
      );
}

class _DeclareSheet extends ConsumerStatefulWidget {
  const _DeclareSheet({required this.vehicleId, required this.timezone});

  final String vehicleId;
  final String timezone;

  @override
  ConsumerState<_DeclareSheet> createState() => _DeclareSheetState();
}

class _DeclareSheetState extends ConsumerState<_DeclareSheet> {
  MaintenanceType? _type;
  DateTime? _start;
  DateTime? _end;
  bool _openEnded = false;
  final _description = TextEditingController();
  String? _error;
  bool _saving = false;

  @override
  void dispose() {
    _description.dispose();
    super.dispose();
  }

  Future<void> _declare() async {
    final type = _type;
    final start = _start;
    if (type == null || start == null) return setState(() => _error = 'Choisissez le type et la date de début.');
    if (!_openEnded && _end == null) return setState(() => _error = 'Choisissez la date de fin ou « sans date de fin ».');
    final now = ref.read(clockProvider)();
    final today = localDateOf(now, widget.timezone);
    // Today starts now; another day starts at 00:00, the end day is included.
    final startAt = start == today ? now : localMidnightUtc(start, widget.timezone);
    final endAt = _openEnded ? null : localMidnightUtc(DateTime(_end!.year, _end!.month, _end!.day + 1), widget.timezone);
    setState(() {
      _saving = true;
      _error = null;
    });
    final outcome = await ref.read(maintenancesProvider(widget.vehicleId).notifier).declare(
          type: type,
          startAt: startAt,
          endAt: endAt,
          description: _description.text,
        );
    if (!mounted) return;
    final failure = outcome.failure;
    if (failure == null) {
      return Navigator.of(context).pop(_impactMessage('Intervention déclarée.', outcome.impactedBookings));
    }
    setState(() {
      _saving = false;
      _error = failure is FieldErrors ? failure.fields.values.first : failure.message;
    });
  }

  @override
  Widget build(BuildContext context) {
    final types = ref.watch(catalogOrFallbackProvider).ownerMaintenanceTypes;
    final today = localDateOf(ref.read(clockProvider)(), widget.timezone);
    final lastDay = today.add(Duration(days: ref.watch(catalogOrFallbackProvider).limits.calendarHorizonDays));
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
              Text('Déclarer une intervention', style: context.textStyles.titleMedium),
              AppSpacing.gap16,
              AppDropdownField<MaintenanceType>(
                label: 'Type',
                value: _type,
                items: {for (final type in types) type: type.label},
                onChanged: (type) => setState(() => _type = type),
              ),
              if (_type?.isPlanned ?? false) ...[
                AppSpacing.gap8,
                Text('Une maintenance planifiée ne peut pas chevaucher une réservation.', style: context.textStyles.bodySmall),
              ],
              AppSpacing.gap16,
              KycDateField(
                label: 'Début',
                value: _start,
                firstDate: today.subtract(const Duration(days: 30)),
                lastDate: lastDay,
                onChanged: (date) => setState(() => _start = date),
              ),
              AppSpacing.gap16,
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: const Text('Sans date de fin (véhicule immobilisé)'),
                value: _openEnded,
                onChanged: (value) => setState(() => _openEnded = value ?? false),
              ),
              if (!_openEnded)
                KycDateField(
                  label: 'Fin (incluse)',
                  value: _end,
                  firstDate: _start ?? today,
                  lastDate: lastDay,
                  onChanged: (date) => setState(() => _end = date),
                ),
              AppSpacing.gap16,
              AppTextField(label: 'Description (facultatif)', controller: _description, maxLines: 4, minLines: 2, maxLength: 1000),
              if (_error case final error?) ...[AppSpacing.gap8, FailureMessage(error)],
              AppSpacing.gap16,
              PrimaryButton(label: 'Déclarer', isLoading: _saving, onPressed: _declare),
            ],
          ),
        ),
      ),
    );
  }
}
