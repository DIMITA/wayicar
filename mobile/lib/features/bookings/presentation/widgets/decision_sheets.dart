import 'package:flutter/material.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/choice_tile.dart';
import '../../domain/booking_codes.dart';

/// The owner's answer: a reason (refusal only) and a message to the renter.
typedef OwnerDecision = ({RefusalReason? reason, String message});

/// Null when the owner closes the sheet.
Future<OwnerDecision?> showDecisionSheet(BuildContext context, {required bool accept}) =>
    showModalBottomSheet<OwnerDecision>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => _DecisionSheet(accept: accept),
    );

class _DecisionSheet extends StatefulWidget {
  const _DecisionSheet({required this.accept});

  final bool accept;

  @override
  State<_DecisionSheet> createState() => _DecisionSheetState();
}

class _DecisionSheetState extends State<_DecisionSheet> {
  final _message = TextEditingController();
  RefusalReason? _reason;

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  void _send() => Navigator.of(context).pop<OwnerDecision>((reason: _reason, message: _message.text));

  @override
  Widget build(BuildContext context) {
    final accept = widget.accept;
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
              Text(accept ? 'Accepter la demande' : 'Refuser la demande', style: context.textStyles.titleMedium),
              AppSpacing.gap8,
              Text(
                accept
                    ? 'Le locataire aura alors un délai pour payer. Le créneau reste réservé pour lui.'
                    : 'Le créneau sera libéré. Le locataire n’a rien payé.',
                style: context.textStyles.bodyMedium,
              ),
              if (!accept) ...[
                AppSpacing.gap16,
                Text('Motif', style: context.textStyles.labelMedium),
                AppSpacing.gap8,
                for (final reason in RefusalReason.values) ...[
                  ChoiceTile(
                    label: reason.label,
                    selected: _reason == reason,
                    onTap: () => setState(() => _reason = reason),
                  ),
                  AppSpacing.gap8,
                ],
              ],
              AppSpacing.gap16,
              AppTextField(
                label: 'Message au locataire (facultatif)',
                controller: _message,
                maxLines: 3,
                maxLength: 1000,
                textCapitalization: TextCapitalization.sentences,
              ),
              AppSpacing.gap16,
              if (accept)
                PrimaryButton(label: 'Accepter la demande', onPressed: _send)
              else
                DangerButton(label: 'Refuser la demande', onPressed: _reason == null ? null : _send),
              AppSpacing.gap8,
              GhostButton(label: 'Revenir', onPressed: () => Navigator.of(context).pop()),
            ],
          ),
        ),
      ),
    );
  }
}
