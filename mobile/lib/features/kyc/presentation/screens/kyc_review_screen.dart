import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/kyc_document.dart';
import '../../domain/kyc_file.dart';
import '../kyc_controller.dart';
import '../kyc_presentation.dart';

/// Last check before POST /me/kyc/submit.
class KycReviewScreen extends ConsumerStatefulWidget {
  const KycReviewScreen({super.key});

  @override
  ConsumerState<KycReviewScreen> createState() => _KycReviewScreenState();
}

class _KycReviewScreenState extends ConsumerState<KycReviewScreen> {
  bool _sending = false;
  AppFailure? _failure;

  Future<void> _submit() async {
    setState(() {
      _sending = true;
      _failure = null;
    });
    final failure = await ref.read(kycControllerProvider.notifier).submit();
    if (!mounted) return;
    setState(() {
      _sending = false;
      _failure = failure;
    });
    if (failure != null) return;
    showMessage(context, 'Dossier transmis. Nous vous informerons de la décision par SMS et e-mail.');
    if (context.canPop()) context.pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final file = ref.watch(kycControllerProvider).value;
    if (file == null) {
      return const Scaffold(appBar: AppHeader(title: 'Votre dossier'), body: LoadingView());
    }
    final failure = _failure;
    return FormScreen(
      title: 'Votre dossier',
      content: [
        const StepHeading(
          title: 'Vérifiez votre dossier',
          subtitle: 'Un opérateur examinera ces documents. Vous ne pourrez plus les modifier '
              'pendant l’examen.',
        ),
        Column(
          children: [
            for (final type in file.requiredDocuments) ...[
              _DocumentSummary(type: type, file: file),
              AppSpacing.gap8,
            ],
          ],
        ),
        const InfoNote('En transmettant votre dossier, vous certifiez que ces documents sont '
            'authentiques et qu’ils vous appartiennent.'),
        if (failure != null) FailureMessage(failure.message),
      ],
      actions: [
        PrimaryButton(
          label: 'Transmettre mon dossier',
          isLoading: _sending,
          onPressed: file.canSubmit ? _submit : null,
        ),
      ],
    );
  }
}

class _DocumentSummary extends StatelessWidget {
  const _DocumentSummary({required this.type, required this.file});

  final KycDocumentType type;
  final KycFile file;

  String? get _details {
    final document = file.documentOf(type);
    if (document == null) return null;
    final expiry = document.expiryDate;
    return [
      ?document.kind?.label,
      if (document.documentNumberLast4 != null) 'n° •••• ${document.documentNumberLast4}',
      if (document.categories.isNotEmpty) 'catégories ${document.categories.join(', ')}',
      if (expiry != null) 'expire le ${formatShortDate(expiry)}',
    ].join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    final details = _details;
    final progress = file.progressOf(type);
    return Container(
      padding: AppSpacing.screenPadding,
      decoration: BoxDecoration(
        color: context.colors.surface,
        borderRadius: AppRadii.borderM,
        border: Border.all(color: context.tokens.divider),
      ),
      child: Row(
        children: [
          AppIcon(iconFor(type), size: AppSizes.menuIcon),
          AppSpacing.gap12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(type.label, style: context.textStyles.bodyLarge),
                if (details != null && details.isNotEmpty) ...[
                  AppSpacing.gap2,
                  Text(details, style: context.textStyles.bodySmall),
                ],
              ],
            ),
          ),
          AppSpacing.gap8,
          Icon(
            progress.needsAction ? Icons.error_outline : Icons.check_circle_outline,
            size: AppSizes.iconM,
            color: progress.needsAction ? context.tokens.warning : context.colors.primary,
            semanticLabel: progress.label,
          ),
        ],
      ),
    );
  }
}
