import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../core/utils/phone_number_validator.dart';
import '../../../../shared/widgets/app_dropdown_field.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/time_picker.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../data/vehicle_location_service.dart';
import '../../domain/quote_estimate.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_catalog.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_form.dart';
import 'vehicle_form_fields.dart';

/// The form of one editable section, used by the wizard and the edit screens.
class VehicleSectionForm extends StatelessWidget {
  const VehicleSectionForm({
    super.key,
    required this.section,
    required this.form,
    required this.errors,
    required this.catalog,
    required this.onChanged,
  });

  final VehicleSection section;
  final VehicleForm form;
  final Map<String, String> errors;
  final VehicleCatalog catalog;
  final ValueChanged<VehicleForm> onChanged;

  @override
  Widget build(BuildContext context) {
    final fields = switch (section) {
      VehicleSection.identity => _identity(),
      VehicleSection.characteristics => _characteristics(context),
      VehicleSection.equipment => [_EquipmentPicker(form: form, errors: errors, catalog: catalog, onChanged: onChanged)],
      VehicleSection.location => [_LocationFields(form: form, errors: errors, catalog: catalog, onChanged: onChanged)],
      VehicleSection.pricing => _pricing(context),
      VehicleSection.photos || VehicleSection.documents => const <Widget>[],
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < fields.length; i++) ...[if (i > 0) AppSpacing.gap16, fields[i]],
      ],
    );
  }

  VehicleTextField _text(
    String field,
    String label, {
    String? hint,
    String? helper,
    TextCapitalization capitalization = TextCapitalization.sentences,
    int maxLines = 1,
    int? maxLength,
  }) =>
      VehicleTextField(
        field: field,
        label: label,
        form: form,
        errors: errors,
        onChanged: onChanged,
        hint: hint,
        helperText: helper,
        textCapitalization: capitalization,
        maxLines: maxLines,
        minLines: maxLines > 1 ? 3 : null,
        maxLength: maxLength,
      );

  VehicleTextField _number(String field, String label, {String? hint, String? helper, String? unit}) =>
      VehicleTextField.number(
        field: field,
        label: label,
        form: form,
        errors: errors,
        onChanged: onChanged,
        hint: hint,
        helperText: helper,
        suffix: unit == null ? null : FieldUnit(unit),
      );

  List<Widget> _identity() => [
        _text(VehicleFields.brand, 'Marque', hint: 'Toyota', capitalization: TextCapitalization.words),
        _text(VehicleFields.model, 'Modèle', hint: 'Corolla', capitalization: TextCapitalization.words),
        _text(VehicleFields.version, 'Version (facultatif)', hint: '1.8 Hybride'),
        _number(VehicleFields.year, 'Année', hint: '2019'),
        _text(
          VehicleFields.plateNumber,
          'Immatriculation',
          hint: 'AB 1234 RB',
          helper: 'Elle n’est jamais montrée aux locataires.',
          capitalization: TextCapitalization.characters,
        ),
        _text(
          VehicleFields.vin,
          'Numéro de châssis (VIN, facultatif)',
          hint: '17 caractères, sur la carte grise',
          capitalization: TextCapitalization.characters,
        ),
      ];

  List<Widget> _characteristics(BuildContext context) {
    final electrified = form.energy?.isElectrified ?? false;
    final description = form[VehicleFields.description];
    return [
      _ChipChoice(
        label: 'Catégorie',
        options: {for (final code in catalog.categories) code: categoryLabel(code)},
        value: form[VehicleFields.category],
        errorText: errors[VehicleFields.category],
        onSelected: (code) => onChanged(form.withValue(VehicleFields.category, code)),
      ),
      _ChipChoice(
        label: 'Énergie',
        options: {for (final energy in Energy.values) energy.apiName: energy.label},
        value: form[VehicleFields.energy],
        errorText: errors[VehicleFields.energy],
        onSelected: (code) => onChanged(form.withValue(VehicleFields.energy, code)),
      ),
      _ChipChoice(
        label: 'Boîte de vitesses',
        options: {for (final transmission in Transmission.values) transmission.apiName: transmission.label},
        value: form[VehicleFields.transmission],
        errorText: errors[VehicleFields.transmission],
        onSelected: (code) => onChanged(form.withValue(VehicleFields.transmission, code)),
      ),
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _number(VehicleFields.seats, 'Places', hint: '5')),
          AppSpacing.gap12,
          Expanded(child: _number(VehicleFields.doors, 'Portes', hint: '4')),
        ],
      ),
      _text(VehicleFields.color, 'Couleur', hint: 'Gris', capitalization: TextCapitalization.sentences),
      _number(VehicleFields.mileageKm, 'Kilométrage', hint: '85000', unit: 'km'),
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _number(VehicleFields.powerHp, 'Puissance (facultatif)', unit: 'ch')),
          AppSpacing.gap12,
          Expanded(child: _number(VehicleFields.trunkLitres, 'Coffre (facultatif)', unit: 'L')),
        ],
      ),
      if (electrified) ...[
        _number(VehicleFields.evRangeKm, 'Autonomie (facultatif)', unit: 'km'),
        _text(VehicleFields.evPlugType, 'Type de prise (facultatif)', hint: 'Type 2'),
        _number(VehicleFields.evChargingKw, 'Puissance de recharge (facultatif)', unit: 'kW'),
      ],
      _text(
        VehicleFields.description,
        'Description',
        hint: 'État, confort, usage idéal : ce qui rassure un locataire.',
        helper: '${catalog.limits.descriptionMinLength} caractères minimum.',
        maxLines: 6,
        maxLength: 2000,
      ),
      if (containsContactDetails(description))
        const InfoNote('Retirez téléphone, e-mail et liens : les échanges passent par la messagerie Wayicar.'),
    ];
  }

  List<Widget> _pricing(BuildContext context) {
    final limits = catalog.limits;
    final limited = form.kmLimited;
    return [
      _number(
        VehicleFields.dailyPrice,
        'Prix par jour',
        hint: '35000',
        helper: 'Entre ${formatFcfa(limits.minDailyPrice)} et ${formatFcfa(limits.maxDailyPrice)}.',
        unit: 'FCFA',
      ),
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: _number(
              VehicleFields.weeklyDiscountPercent,
              'Réduction semaine',
              helper: 'Dès ${limits.weeklyDiscountMinDays} jours.',
              unit: '%',
            ),
          ),
          AppSpacing.gap12,
          Expanded(
            child: _number(
              VehicleFields.monthlyDiscountPercent,
              'Réduction mois',
              helper: 'Dès ${limits.monthlyDiscountMinDays} jours.',
              unit: '%',
            ),
          ),
        ],
      ),
      _number(
        VehicleFields.depositAmount,
        'Caution',
        hint: '100000',
        helper: 'Payée avec la location, rendue au locataire après le retour s’il n’y a pas de dommage.',
        unit: 'FCFA',
      ),
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _number(VehicleFields.minRentalDays, 'Durée minimale', hint: '1', unit: 'j')),
          AppSpacing.gap12,
          Expanded(child: _number(VehicleFields.maxRentalDays, 'Durée maximale', hint: 'Libre', unit: 'j')),
        ],
      ),
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: const Text('Limiter le kilométrage'),
        subtitle: Text(limited ? 'Un prix par kilomètre au-delà du forfait.' : 'Kilométrage illimité.'),
        value: limited,
        onChanged: (value) => onChanged(form.withValues({
          VehicleFields.kmLimited: value.toString(),
          if (!value) ...{VehicleFields.includedKmPerDay: '', VehicleFields.extraKmPrice: ''},
        })),
      ),
      if (limited)
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: _number(VehicleFields.includedKmPerDay, 'Inclus par jour', hint: '200', unit: 'km')),
            AppSpacing.gap12,
            Expanded(child: _number(VehicleFields.extraKmPrice, 'Km supplémentaire', hint: '150', unit: 'FCFA')),
          ],
        ),
      _number(
        VehicleFields.halfDayPrice,
        'Prix de la demi-journée (facultatif)',
        helper: 'Pour une location de ${limits.halfDayMaxHours} heures ou moins. Vide : la journée entière est due.',
        unit: 'FCFA',
      ),
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        title: const Text('Livrer le véhicule'),
        subtitle: Text(
          form.deliveryOffered
              ? 'Le locataire choisit le lieu et paie les frais avec la location.'
              : 'Le locataire vient chercher le véhicule.',
        ),
        value: form.deliveryOffered,
        onChanged: (value) => onChanged(form.withValue(VehicleFields.deliveryOffered, value.toString())),
      ),
      if (form.deliveryOffered) ...[
        _number(
          VehicleFields.deliveryRadiusKm,
          'Distance maximale',
          hint: '15',
          helper: 'Jusqu’à ${limits.maxDeliveryRadiusKm} km, à vol d’oiseau.',
          unit: 'km',
        ),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: _number(VehicleFields.deliveryBaseFee, 'Forfait', hint: '2000', unit: 'FCFA')),
            AppSpacing.gap12,
            Expanded(child: _number(VehicleFields.deliveryFeePerKm, 'Prix par km', hint: '300', unit: 'FCFA')),
          ],
        ),
      ],
      QuotePreview(form: form, limits: limits),
    ];
  }
}

/// Live price of 1, 7 and 30 days as the owner types (computed on the
/// phone, works offline).
class QuotePreview extends StatelessWidget {
  const QuotePreview({super.key, required this.form, required this.limits});

  final VehicleForm form;
  final VehicleLimits limits;

  @override
  Widget build(BuildContext context) {
    final daily = parseWhole(form[VehicleFields.dailyPrice]);
    if (daily == null || daily <= 0) return const SizedBox.shrink();
    final lines = [
      for (final days in [1, limits.weeklyDiscountMinDays, limits.monthlyDiscountMinDays])
        estimateQuote(
          dailyPrice: daily,
          days: days,
          weeklyDiscountPercent: parseWhole(form[VehicleFields.weeklyDiscountPercent]) ?? 0,
          monthlyDiscountPercent: parseWhole(form[VehicleFields.monthlyDiscountPercent]) ?? 0,
          includedKmPerDay: form.kmLimited ? parseWhole(form[VehicleFields.includedKmPerDay]) : null,
          weeklyDiscountMinDays: limits.weeklyDiscountMinDays,
          monthlyDiscountMinDays: limits.monthlyDiscountMinDays,
        ),
    ];
    return Semantics(
      container: true,
      label: 'Aperçu du prix pour le locataire',
      child: Container(
        padding: AppSpacing.screenPadding,
        decoration: BoxDecoration(
          color: context.tokens.surfaceMuted,
          borderRadius: AppRadii.borderM,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Ce que paiera le locataire', style: context.textStyles.labelMedium),
            AppSpacing.gap8,
            for (final quote in lines) _QuoteLine(quote: quote),
            AppSpacing.gap4,
            Text(
              'Hors frais de service, options et tarifs saisonniers.',
              style: context.textStyles.bodySmall,
            ),
          ],
        ),
      ),
    );
  }
}

class _QuoteLine extends StatelessWidget {
  const _QuoteLine({required this.quote});

  final QuoteEstimate quote;

  @override
  Widget build(BuildContext context) {
    final days = quote.days == 1 ? '1 jour' : '${quote.days} jours';
    final km = quote.includedKm == null ? 'km illimités' : '${quote.includedKm} km inclus';
    final discount = quote.discountPercent > 0 ? ' · −${quote.discountPercent} %' : '';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
      child: Row(
        children: [
          Expanded(child: Text('$days$discount · $km', style: context.textStyles.bodyMedium)),
          Text(formatFcfa(quote.totalAmount), style: context.textStyles.labelLarge),
        ],
      ),
    );
  }
}

/// A single choice among a few values, as chips.
class _ChipChoice extends StatelessWidget {
  const _ChipChoice({
    required this.label,
    required this.options,
    required this.value,
    required this.onSelected,
    this.errorText,
  });

  final String label;
  final Map<String, String> options;
  final String value;
  final ValueChanged<String> onSelected;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: context.textStyles.labelMedium),
        AppSpacing.gap8,
        Wrap(
          spacing: AppSpacing.s8,
          runSpacing: AppSpacing.s8,
          children: [
            for (final MapEntry(key: code, value: text) in options.entries)
              SelectableChip(label: text, selected: code == value, onTap: () => onSelected(code)),
          ],
        ),
        if (errorText != null) ...[
          AppSpacing.gap4,
          Text(errorText!, style: context.textStyles.bodySmall?.copyWith(color: context.colors.error)),
        ],
      ],
    );
  }
}

/// MFC-03F: standard equipment (chips) and paid or free options (price and
/// unit each).
class _EquipmentPicker extends StatelessWidget {
  const _EquipmentPicker({required this.form, required this.errors, required this.catalog, required this.onChanged});

  final VehicleForm form;
  final Map<String, String> errors;
  final VehicleCatalog catalog;
  final ValueChanged<VehicleForm> onChanged;

  void _toggleEquipment(String code) {
    final next = {...form.equipment};
    if (!next.remove(code)) next.add(code);
    onChanged(form.withEquipment(next));
  }

  void _toggleOption(String code) {
    final existing = form.options.where((option) => option.code == code).firstOrNull;
    onChanged(form.withOptions(existing == null
        ? [...form.options, VehicleOption(code: code, price: -1, unit: OptionUnit.perDay)]
        : form.options.where((option) => option.code != code).toList()));
  }

  void _updateOption(VehicleOption updated) => onChanged(form.withOptions([
        for (final option in form.options) option.code == updated.code ? updated : option,
      ]));

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final MapEntry(key: group, value: codes) in catalog.equipment.entries) ...[
          Text(groupLabel(group), style: context.textStyles.labelMedium),
          AppSpacing.gap8,
          Wrap(
            spacing: AppSpacing.s8,
            runSpacing: AppSpacing.s8,
            children: [
              for (final code in codes)
                SelectableChip(
                  label: equipmentLabel(code),
                  selected: form.equipment.contains(code),
                  onTap: () => _toggleEquipment(code),
                ),
            ],
          ),
          AppSpacing.gap16,
        ],
        Text('Options proposées au locataire', style: context.textStyles.titleMedium),
        AppSpacing.gap4,
        Text('Indiquez 0 pour une option offerte.', style: context.textStyles.bodySmall),
        AppSpacing.gap12,
        for (final MapEntry(key: group, value: codes) in catalog.options.entries) ...[
          Text(groupLabel(group), style: context.textStyles.labelMedium),
          AppSpacing.gap8,
          for (final code in codes)
            _OptionRow(
              code: code,
              option: form.options.where((option) => option.code == code).firstOrNull,
              errorText: errors[VehicleFields.option(code)],
              onToggle: () => _toggleOption(code),
              onChanged: _updateOption,
            ),
          AppSpacing.gap8,
        ],
      ],
    );
  }
}

class _OptionRow extends StatefulWidget {
  const _OptionRow({
    required this.code,
    required this.option,
    required this.onToggle,
    required this.onChanged,
    this.errorText,
  });

  final String code;
  final VehicleOption? option;
  final VoidCallback onToggle;
  final ValueChanged<VehicleOption> onChanged;
  final String? errorText;

  @override
  State<_OptionRow> createState() => _OptionRowState();
}

class _OptionRowState extends State<_OptionRow> {
  late final _price = TextEditingController(text: _priceText(widget.option));

  static String _priceText(VehicleOption? option) =>
      option == null || option.price < 0 ? '' : option.price.toString();

  @override
  void dispose() {
    _price.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final option = widget.option;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: Text(optionLabel(widget.code)),
          value: option != null,
          onChanged: (_) => widget.onToggle(),
        ),
        if (option != null)
          Padding(
            padding: const EdgeInsets.only(bottom: AppSpacing.s8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: AppTextField(
                    label: 'Tarif',
                    controller: _price,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    errorText: widget.errorText,
                    suffix: const FieldUnit('FCFA'),
                    onChanged: (text) => widget.onChanged(option.copyWith(price: parseWhole(text) ?? -1)),
                  ),
                ),
                AppSpacing.gap12,
                Expanded(
                  child: AppDropdownField<OptionUnit>(
                    label: 'Facturé',
                    value: option.unit,
                    items: {for (final unit in OptionUnit.values) unit: unit.label},
                    onChanged: (unit) => widget.onChanged(option.copyWith(unit: unit)),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// MFC-03A §4: handover place. The position comes from the phone (no map
/// plugin) or can be typed.
class _LocationFields extends ConsumerStatefulWidget {
  const _LocationFields({required this.form, required this.errors, required this.catalog, required this.onChanged});

  final VehicleForm form;
  final Map<String, String> errors;
  final VehicleCatalog catalog;
  final ValueChanged<VehicleForm> onChanged;

  @override
  ConsumerState<_LocationFields> createState() => _LocationFieldsState();
}

class _LocationFieldsState extends ConsumerState<_LocationFields> {
  bool _locating = false;
  String? _locationError;
  late bool _manual = widget.form.hasCoordinates;

  VehicleForm get form => widget.form;

  static String _countryLabel(String code) =>
      UemoaCountry.values.where((country) => country.isoCode.name == code).firstOrNull?.label ?? code;

  Future<void> _locate() async {
    setState(() {
      _locating = true;
      _locationError = null;
    });
    try {
      final (latitude, longitude) = await ref.read(vehicleLocationServiceProvider).currentPosition();
      widget.onChanged(form.withValues({
        VehicleFields.latitude: latitude.toStringAsFixed(6),
        VehicleFields.longitude: longitude.toStringAsFixed(6),
      }));
    } on LocationUnavailable catch (error) {
      _locationError = error.message;
    }
    if (mounted) setState(() => _locating = false);
  }

  VehicleTextField _text(String field, String label, {String? hint, String? helper, int maxLines = 1}) =>
      VehicleTextField(
        field: field,
        label: label,
        form: form,
        errors: widget.errors,
        onChanged: widget.onChanged,
        hint: hint,
        helperText: helper,
        maxLines: maxLines,
        minLines: maxLines > 1 ? 3 : null,
      );

  @override
  Widget build(BuildContext context) {
    final positionError = widget.errors[VehicleFields.location];
    final children = <Widget>[
      AppDropdownField<String>(
        label: 'Pays',
        value: form[VehicleFields.countryCode].isEmpty ? null : form[VehicleFields.countryCode],
        items: {for (final code in widget.catalog.countries) code: _countryLabel(code)},
        errorText: widget.errors[VehicleFields.countryCode],
        onChanged: (code) => widget.onChanged(form.withValue(VehicleFields.countryCode, code ?? '')),
      ),
      _text(VehicleFields.city, 'Ville', hint: 'Cotonou'),
      _text(VehicleFields.locationLabel, 'Quartier', hint: 'Fidjrossè', helper: 'Seul le quartier est visible avant la réservation.'),
      _text(VehicleFields.address, 'Adresse précise', hint: 'Rue, repère, couleur du portail'),
      _PositionCard(
        hasPosition: form.hasCoordinates,
        locating: _locating,
        errorText: _locationError ?? positionError,
        onLocate: _locate,
        onTypeCoordinates: () => setState(() => _manual = true),
      ),
      if (_manual) ...[
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: _coordinate(VehicleFields.latitude, 'Latitude', '6.3654')),
            AppSpacing.gap12,
            Expanded(child: _coordinate(VehicleFields.longitude, 'Longitude', '2.4183')),
          ],
        ),
      ],
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(child: _TimeField(label: 'Remise à partir de', field: VehicleFields.handoverStartTime, form: form, errors: widget.errors, onChanged: widget.onChanged)),
          AppSpacing.gap12,
          Expanded(child: _TimeField(label: 'Jusqu’à', field: VehicleFields.handoverEndTime, form: form, errors: widget.errors, onChanged: widget.onChanged)),
        ],
      ),
      _text(VehicleFields.rentalRules, 'Règles de location (facultatif)', hint: 'Non-fumeur, animaux…', maxLines: 4),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < children.length; i++) ...[if (i > 0) AppSpacing.gap16, children[i]],
      ],
    );
  }

  Widget _coordinate(String field, String label, String hint) => VehicleTextField(
        field: field,
        label: label,
        form: form,
        errors: const {},
        onChanged: widget.onChanged,
        hint: hint,
        keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
        inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,-]'))],
      );
}

class _PositionCard extends StatelessWidget {
  const _PositionCard({
    required this.hasPosition,
    required this.locating,
    required this.onLocate,
    required this.onTypeCoordinates,
    this.errorText,
  });

  final bool hasPosition;
  final bool locating;
  final VoidCallback onLocate;
  final VoidCallback onTypeCoordinates;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Position du lieu de remise', style: context.textStyles.labelMedium),
        AppSpacing.gap4,
        Text(
          hasPosition
              ? 'Position enregistrée. Elle sert à la recherche et n’est jamais montrée avant la réservation.'
              : 'Placez-vous au lieu de remise et enregistrez votre position.',
          style: context.textStyles.bodySmall,
        ),
        AppSpacing.gap8,
        OutlinedButton.icon(
          onPressed: locating ? null : onLocate,
          icon: Icon(hasPosition ? Icons.check_circle_outline : Icons.my_location),
          label: Text(locating
              ? 'Localisation…'
              : hasPosition
                  ? 'Mettre à jour ma position'
                  : 'Utiliser ma position actuelle'),
        ),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton(onPressed: onTypeCoordinates, child: const Text('Saisir les coordonnées')),
        ),
        if (errorText != null) FailureMessage(errorText!),
      ],
    );
  }
}

/// HH:MM chosen with the system time picker.
class _TimeField extends StatefulWidget {
  const _TimeField({required this.label, required this.field, required this.form, required this.errors, required this.onChanged});

  final String label;
  final String field;
  final VehicleForm form;
  final Map<String, String> errors;
  final ValueChanged<VehicleForm> onChanged;

  @override
  State<_TimeField> createState() => _TimeFieldState();
}

class _TimeFieldState extends State<_TimeField> {
  late final _text = TextEditingController(text: widget.form[widget.field]);

  @override
  void didUpdateWidget(_TimeField oldWidget) {
    super.didUpdateWidget(oldWidget);
    final value = widget.form[widget.field];
    if (value != _text.text) _text.text = value;
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    final parts = widget.form[widget.field].split(':');
    final initial = parts.length == 2
        ? TimeOfDay(hour: int.tryParse(parts[0]) ?? 8, minute: int.tryParse(parts[1]) ?? 0)
        : const TimeOfDay(hour: 8, minute: 0);
    final picked = await pickTimeOfDay(context, initial: initial, help: widget.label);
    if (picked == null) return;
    final value = '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    widget.onChanged(widget.form.withValue(widget.field, value));
  }

  @override
  Widget build(BuildContext context) => AppTextField(
        label: widget.label,
        controller: _text,
        hint: 'HH:MM',
        readOnly: true,
        onTap: _pick,
        errorText: widget.errors[widget.field],
        suffix: const Icon(Icons.schedule),
      );
}
