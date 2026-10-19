import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/kyc_document.dart';
import '../../domain/kyc_fields.dart';
import '../kyc_draft_controller.dart';

/// MFC-02A step 1: which identity document the user will photograph.
class IdentityTypeScreen extends ConsumerWidget {
  const IdentityTypeScreen({super.key});

  static String _hint(IdentityDocumentKind kind) =>
      kind.needsBack ? 'Photo du recto et du verso' : 'Photo de la page avec votre photo';

  Future<void> _continue(BuildContext context) async {
    final sent = await context.push<bool>(AppRoutes.kycIdentityPhotos);
    if (sent == true && context.mounted && context.canPop()) context.pop(true);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fields = ref.watch(kycDraftProvider).of(KycDocumentType.identity).fields;
    final selected = IdentityDocumentKind.fromApi(fields[KycFields.kind]);
    return FormScreen(
      title: KycDocumentType.identity.label,
      content: [
        const StepHeading(
          title: 'Quelle pièce allez-vous photographier ?',
          subtitle: 'Choisissez un document officiel, en cours de validité et à votre nom.',
        ),
        RadioGroup<IdentityDocumentKind>(
          groupValue: selected,
          onChanged: (kind) {
            if (kind != null) ref.read(kycDraftProvider.notifier).chooseIdentityKind(kind);
          },
          child: Column(
            children: [
              for (final kind in IdentityDocumentKind.values) ...[
                _KindOption(kind: kind, hint: _hint(kind), selected: kind == selected),
                AppSpacing.gap12,
              ],
            ],
          ),
        ),
      ],
      actions: [
        PrimaryButton(label: 'Continuer', onPressed: selected == null ? null : () => _continue(context)),
      ],
    );
  }
}

class _KindOption extends StatelessWidget {
  const _KindOption({required this.kind, required this.hint, required this.selected});

  final IdentityDocumentKind kind;
  final String hint;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? context.tokens.brandSoft : context.colors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadii.borderM,
        side: BorderSide(
          color: selected ? context.colors.primary : context.tokens.divider,
          width: selected ? AppSizes.focusBorderWidth : AppSizes.borderWidth,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: RadioListTile<IdentityDocumentKind>(
        value: kind,
        title: Text(kind.label, style: context.textStyles.bodyLarge),
        subtitle: Text(hint, style: context.textStyles.bodySmall),
        controlAffinity: ListTileControlAffinity.trailing,
      ),
    );
  }
}
