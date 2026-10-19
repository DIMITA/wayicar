import 'package:flutter/material.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_text_field.dart';

/// Issuing countries offered in the forms (ISO 3166 alpha-2), West Africa first.
const kycCountries = {
  'BJ': 'Bénin',
  'BF': 'Burkina Faso',
  'CI': 'Côte d’Ivoire',
  'GH': 'Ghana',
  'GN': 'Guinée',
  'GW': 'Guinée-Bissau',
  'ML': 'Mali',
  'NE': 'Niger',
  'NG': 'Nigeria',
  'SN': 'Sénégal',
  'TG': 'Togo',
  'CM': 'Cameroun',
  'CG': 'Congo',
  'CD': 'République démocratique du Congo',
  'GA': 'Gabon',
  'MA': 'Maroc',
  'FR': 'France',
};

/// Read-only field opening a date picker, shown as JJ/MM/AAAA.
class KycDateField extends StatefulWidget {
  const KycDateField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    required this.firstDate,
    required this.lastDate,
    this.errorText,
    this.helperText,
  });

  final String label;
  final DateTime? value;
  final ValueChanged<DateTime> onChanged;
  final DateTime firstDate;
  final DateTime lastDate;
  final String? errorText;
  final String? helperText;

  @override
  State<KycDateField> createState() => _KycDateFieldState();
}

class _KycDateFieldState extends State<KycDateField> {
  late final _text = TextEditingController(text: _format(widget.value));

  static String _format(DateTime? date) => date == null ? '' : formatShortDate(date);

  @override
  void didUpdateWidget(KycDateField oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.value != widget.value) _text.text = _format(widget.value);
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    final initial = widget.value ?? widget.lastDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: initial.isBefore(widget.firstDate) ? widget.firstDate : initial,
      firstDate: widget.firstDate,
      lastDate: widget.lastDate,
      locale: const Locale('fr', 'FR'),
      helpText: widget.label,
      cancelText: 'Annuler',
      confirmText: 'Valider',
    );
    if (picked != null) widget.onChanged(picked);
  }

  @override
  Widget build(BuildContext context) => AppTextField(
        label: widget.label,
        controller: _text,
        hint: 'JJ/MM/AAAA',
        readOnly: true,
        onTap: _pick,
        errorText: widget.errorText,
        helperText: widget.helperText,
        suffix: const Icon(Icons.calendar_today_outlined),
      );
}

/// Country chooser with its label above, like [AppTextField].
class KycCountryField extends StatelessWidget {
  const KycCountryField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.errorText,
    this.optional = false,
  });

  final String label;
  final String? value;
  final ValueChanged<String?> onChanged;
  final String? errorText;

  /// Adds a « Non renseignée » choice.
  final bool optional;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: context.textStyles.labelMedium),
        AppSpacing.gap8,
        DropdownButtonFormField<String?>(
          initialValue: kycCountries.containsKey(value) ? value : null,
          isExpanded: true,
          decoration: InputDecoration(errorText: errorText, hintText: 'Choisissez un pays'),
          style: context.textStyles.bodyLarge,
          items: [
            if (optional) const DropdownMenuItem<String?>(child: Text('Non renseignée')),
            for (final MapEntry(:key, :value) in kycCountries.entries)
              DropdownMenuItem(value: key, child: Text(value)),
          ],
          onChanged: onChanged,
        ),
      ],
    );
  }
}
