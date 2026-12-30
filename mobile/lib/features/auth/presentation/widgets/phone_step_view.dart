import 'package:flutter/material.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/identifier.dart';
import '../../../../core/utils/phone_number_validator.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/phone_field.dart';

/// Phone entry step (Figma 03), shared by sign-up and SMS login.
class PhoneStepView extends StatefulWidget {
  const PhoneStepView({
    super.key,
    required this.headerTitle,
    required this.onSubmit,
    required this.isSubmitting,
    this.failure,
    this.initialCountry = defaultCountry,
    this.subtitle = 'Nous vous envoyons un code par SMS pour vérifier votre numéro.',
  });

  final String headerTitle;
  final Future<void> Function(String rawPhone, UemoaCountry country) onSubmit;
  final bool isSubmitting;
  final AppFailure? failure;
  final UemoaCountry initialCountry;
  final String subtitle;

  @override
  State<PhoneStepView> createState() => _PhoneStepViewState();
}

class _PhoneStepViewState extends State<PhoneStepView> {
  static const _invalidCode = 'PHONE_INVALID';

  final _phone = TextEditingController();
  late UemoaCountry _country = widget.initialCountry;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  String get _helper => _country == UemoaCountry.bj
      ? 'Numéro béninois à 10 chiffres, commençant par 01.'
      : 'Votre numéro de mobile, sans l’indicatif.';

  void _submit() => widget.onSubmit(_phone.text, _country);

  @override
  Widget build(BuildContext context) {
    final failure = widget.failure;
    final fieldError = failure?.code == _invalidCode ? failure!.message : null;
    final canSubmit = _phone.text.trim().isNotEmpty;
    return FormScreen(
      title: widget.headerTitle,
      content: [
        StepHeading(title: 'Quel est votre numéro ?', subtitle: widget.subtitle),
        PhoneField(
          controller: _phone,
          country: _country,
          onCountryChanged: (country) => setState(() => _country = country),
          helperText: _helper,
          errorText: fieldError,
          onChanged: (_) => setState(() {}),
          onSubmitted: (_) => canSubmit ? _submit() : null,
        ),
        if (failure != null && fieldError == null) FailureMessage(failureMessageWithDelay(failure)),
      ],
      actions: [
        const _LegalNotice(),
        AppSpacing.gap8,
        PrimaryButton(
          label: 'Recevoir le code par SMS',
          isLoading: widget.isSubmitting,
          onPressed: canSubmit ? _submit : null,
        ),
        SecondaryButton(label: 'Recevoir le code sur WhatsApp', onPressed: () => showComingSoon(context)),
      ],
    );
  }
}

class _LegalNotice extends StatelessWidget {
  const _LegalNotice();

  @override
  Widget build(BuildContext context) {
    final link = TextStyle(color: context.colors.primary, fontWeight: FontWeight.w600);
    return Text.rich(
      TextSpan(children: [
        const TextSpan(text: 'En continuant, vous acceptez les '),
        TextSpan(text: 'Conditions d’utilisation', style: link),
        const TextSpan(text: ' et la '),
        TextSpan(text: 'Politique de confidentialité', style: link),
        const TextSpan(text: ' de Wayicar.'),
      ]),
      style: context.textStyles.bodySmall,
    );
  }
}
