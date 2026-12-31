import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/step_list.dart';
import '../../domain/payment_operator.dart';

/// « Option de paiement » (Figma 09).
class PaymentOptionTile extends StatelessWidget {
  const PaymentOptionTile({super.key, required this.operator, required this.selected, required this.onTap});

  final PaymentOperator operator;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final borderWidth = selected ? AppSizes.focusBorderWidth : AppSizes.borderWidth;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? context.tokens.brandSoft : context.colors.surface,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderL,
          side: BorderSide(color: selected ? context.colors.primary : context.tokens.divider, width: borderWidth),
        ),
        child: InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: AppSizes.paymentOptionHeight),
            child: Padding(
              // Strokes count in the width in Figma.
              padding: EdgeInsets.symmetric(horizontal: AppSpacing.s16 + borderWidth, vertical: AppSpacing.s12),
              child: Row(
                children: [
                  OperatorLogo(operator),
                  AppSpacing.gap12,
                  Expanded(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(operator.label, style: context.textStyles.titleSmall),
                        Text(
                          switch (operator) {
                            PaymentOperator.wallet => 'Débit immédiat de votre solde',
                            PaymentOperator.company => 'Ajouté à la facture du mois, rien à payer pour vous',
                            _ when operator.isApplication => 'Validation dans l’application ${operator.label}',
                            _ => 'Validation par code USSD',
                          },
                          style: context.textStyles.bodySmall,
                        ),
                      ],
                    ),
                  ),
                  AppSpacing.gap12,
                  OptionMarker(selected: selected),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Initial of the operator on its colour (Figma 09, 20).
class OperatorLogo extends StatelessWidget {
  const OperatorLogo(this.operator, {super.key});

  final PaymentOperator operator;

  @override
  Widget build(BuildContext context) {
    final (background, foreground) = switch (operator) {
      PaymentOperator.wave => (AppColors.operateurWave, context.colors.onSurface),
      PaymentOperator.mtn => (AppColors.operateurMtn, context.colors.onSurface),
      PaymentOperator.moov => (AppColors.operateurMoov, context.colors.onPrimary),
      // An operator Figma does not draw.
      _ => (context.tokens.neutralSoft, context.colors.onSurface),
    };
    return ExcludeSemantics(
      child: Container(
        width: AppSizes.operatorLogo,
        height: AppSizes.operatorLogo,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: background, borderRadius: AppRadii.borderLogo),
        child: Text(
          switch (operator) {
            PaymentOperator.wallet => 'W',
            PaymentOperator.company => 'E',
            _ when operator.label.isEmpty => '',
            _ => operator.label[0].toUpperCase(),
          },
          style: context.textStyles.titleSmall?.copyWith(color: foreground),
        ),
      ),
    );
  }
}
