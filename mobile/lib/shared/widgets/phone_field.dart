import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/identifier.dart';
import '../../core/utils/phone_number_validator.dart';
import 'app_icon.dart';

/// Phone input with a UEMOA dial-code picker (Figma 03 « Champ téléphone »).
class PhoneField extends StatelessWidget {
  const PhoneField({
    super.key,
    required this.controller,
    required this.onCountryChanged,
    this.country = defaultCountry,
    this.label = 'Numéro de téléphone',
    this.helperText,
    this.errorText,
    this.onChanged,
    this.onSubmitted,
    this.enabled = true,
  });

  final TextEditingController controller;
  final UemoaCountry country;
  final ValueChanged<UemoaCountry> onCountryChanged;
  final String label;
  final String? helperText;
  final String? errorText;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: context.textStyles.labelMedium),
        AppSpacing.gap8,
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _DialCodeButton(country: country, onTap: enabled ? () => _pickCountry(context) : null),
            AppSpacing.gap8,
            Expanded(
              child: TextField(
                controller: controller,
                enabled: enabled,
                keyboardType: TextInputType.phone,
                autofillHints: const [AutofillHints.telephoneNumberNational],
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9 +]'))],
                onChanged: onChanged,
                onSubmitted: onSubmitted,
                style: context.textStyles.bodyLarge,
                decoration: InputDecoration(
                  hintText: '01 97 12 34 56',
                  helperText: helperText,
                  errorText: errorText,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Future<void> _pickCountry(BuildContext context) async {
    final picked = await showModalBottomSheet<UemoaCountry>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final option in UemoaCountry.values)
              ListTile(
                leading: Text(option.flag, style: context.textStyles.titleLarge),
                title: Text(option.label),
                trailing: Text(option.dialCode, style: context.textStyles.bodyMedium),
                selected: option == country,
                onTap: () => Navigator.of(context).pop(option),
              ),
          ],
        ),
      ),
    );
    if (picked != null) onCountryChanged(picked);
  }
}

class _DialCodeButton extends StatelessWidget {
  const _DialCodeButton({required this.country, required this.onTap});

  final UemoaCountry country;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Indicatif : ${country.label} ${country.dialCode}',
      excludeSemantics: true,
      child: Material(
        color: context.colors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderM,
          side: BorderSide(color: context.colors.outline, width: AppSizes.borderWidth),
        ),
        child: InkWell(
          borderRadius: AppRadii.borderM,
          onTap: onTap,
          child: SizedBox(
            height: AppSizes.fieldHeight,
            child: Padding(
              padding: const EdgeInsets.only(left: AppSpacing.s12, right: AppSpacing.s8),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(country.flag, style: context.textStyles.bodyLarge),
                  AppSpacing.gap8,
                  Text(country.dialCode, style: context.textStyles.bodyLarge),
                  AppSpacing.gap8,
                  const AppIcon(AppIcons.chevronDown, size: AppSizes.iconS),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
