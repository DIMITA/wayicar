import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/icon_field.dart';
import '../../../../shared/widgets/icon_note.dart';
import '../../../../shared/widgets/labelled_field.dart';
import '../../domain/payment_operator.dart';
import 'payment_option_tile.dart';

/// Figma 09, 26b and 27b: the amount, the operator and the paying number.
class PaymentFormView extends StatelessWidget {
  const PaymentFormView({
    super.key,
    required this.amount,
    this.purpose,
    this.onAmount,
    required this.operators,
    required this.selected,
    required this.onSelected,
    required this.phone,
    this.phoneError,
    required this.onPhoneChanged,
    required this.helperText,
    this.message,
    this.isSending = false,
    required this.onPay,
  });

  final int amount;

  /// « Frais de retour · Toyota Corolla · 10 → 12 oct. »
  final String? purpose;

  /// Opens the detail of the amount.
  final VoidCallback? onAmount;
  final List<PaymentOperator> operators;
  final PaymentOperator selected;
  final ValueChanged<PaymentOperator> onSelected;
  final TextEditingController phone;
  final String? phoneError;
  final VoidCallback onPhoneChanged;
  final String helperText;

  /// Why the previous attempt failed.
  final String? message;
  final bool isSending;
  final VoidCallback onPay;

  @override
  Widget build(BuildContext context) => Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.screenMargin,
                AppSpacing.s8,
                AppSpacing.screenMargin,
                AppSpacing.s24,
              ),
              children: [
                if (message case final message?) ...[FailureMessage(message), AppSpacing.gap16],
                _AmountCard(amount: amount, purpose: purpose, onTap: onAmount),
                AppSpacing.gap16,
                Text('Moyen de paiement', style: context.textStyles.titleMedium),
                AppSpacing.gap16,
                for (final (index, operator) in operators.indexed) ...[
                  if (index > 0) AppSpacing.gap8,
                  PaymentOptionTile(
                    operator: operator,
                    selected: selected == operator,
                    onTap: () => onSelected(operator),
                  ),
                ],
                AppSpacing.gap16,
                if (selected != PaymentOperator.wallet) ...[
                  LabelledField(
                    label: 'Numéro ${selected.label}',
                    helperText: helperText,
                    errorText: phoneError,
                    child: _PayingNumberField(
                      controller: phone,
                      hasError: phoneError != null,
                      onChanged: onPhoneChanged,
                    ),
                  ),
                  AppSpacing.gap16,
                ],
                IconNote(
                  'Paiement traité par notre partenaire de paiement agréé. '
                  'Personne ne vous demandera votre code secret.',
                  icon: AppIcons.shieldCheck,
                  iconColor: context.colors.primary,
                  alignment: CrossAxisAlignment.center,
                ),
              ],
            ),
          ),
          ActionBar(
            child: PrimaryButton(label: 'Payer ${formatFcfa(amount)}', isLoading: isSending, onPressed: onPay),
          ),
        ],
      );
}

/// « Montant ». The detail a tap may open is not drawn in Figma.
class _AmountCard extends StatelessWidget {
  const _AmountCard({required this.amount, required this.purpose, required this.onTap});

  final int amount;
  final String? purpose;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: onTap != null,
        hint: onTap == null ? null : 'Voir le détail',
        child: Material(
          color: context.tokens.surfaceMuted,
          borderRadius: AppRadii.borderL,
          child: InkWell(
            borderRadius: AppRadii.borderL,
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s16),
              child: Column(
                children: [
                  Text('Montant à payer', style: context.textStyles.bodySmall),
                  AppSpacing.gap2,
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(formatFcfa(amount), style: context.textStyles.displayLarge),
                  ),
                  if (purpose case final purpose?) ...[
                    AppSpacing.gap2,
                    Text(purpose, textAlign: TextAlign.center, style: context.textStyles.bodySmall),
                  ],
                ],
              ),
            ),
          ),
        ),
      );
}

/// « Champ » with a phone icon.
class _PayingNumberField extends StatelessWidget {
  const _PayingNumberField({required this.controller, required this.hasError, required this.onChanged});

  final TextEditingController controller;
  final bool hasError;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => TextField(
        controller: controller,
        keyboardType: TextInputType.phone,
        inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9 +]'))],
        onChanged: (_) => onChanged(),
        style: context.textStyles.bodyLarge,
        decoration: iconFieldDecoration(context, AppIcons.phone).withError(context, hasError: hasError),
      );
}
