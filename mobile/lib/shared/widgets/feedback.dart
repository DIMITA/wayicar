import 'package:flutter/material.dart';

import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_buttons.dart';

void showMessage(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}

const comingSoonMessage = 'Cette fonction sera bientôt disponible.';

/// A control drawn in Figma whose feature does not exist yet (D-087).
void showComingSoon(BuildContext context) => showMessage(context, comingSoonMessage);

/// Two-button confirmation. The confirm button carries the action verb.
Future<bool> confirmAction(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  bool isDestructive = false,
}) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (context) {
      void answer(bool value) => Navigator.of(context).pop(value);
      return Dialog(
        // A long message must stay reachable on a small phone.
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(AppSpacing.s24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(title, style: context.textStyles.titleMedium),
              AppSpacing.gap8,
              Text(message, style: context.textStyles.bodyMedium),
              AppSpacing.gap24,
              if (isDestructive)
                DangerButton(label: confirmLabel, onPressed: () => answer(true))
              else
                PrimaryButton(label: confirmLabel, onPressed: () => answer(true)),
              AppSpacing.gap12,
              SecondaryButton(label: 'Annuler', onPressed: () => answer(false)),
            ],
          ),
        ),
      );
    },
  );
  return confirmed ?? false;
}
