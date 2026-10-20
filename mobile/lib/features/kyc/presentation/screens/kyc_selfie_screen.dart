import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../data/kyc_photo_capture.dart';
import '../../domain/kyc_document.dart';
import '../kyc_draft_controller.dart';
import '../kyc_requirements_controller.dart';
import '../kyc_upload_controller.dart';
import '../widgets/kyc_cards.dart';
import '../widgets/kyc_upload_widgets.dart';

/// MFC-02C: live selfie with the front camera, compared by an operator with
/// the identity document photo.
class KycSelfieScreen extends ConsumerWidget {
  const KycSelfieScreen({super.key});

  static const _type = KycDocumentType.selfie;

  static const _tips = [
    (Icons.wb_sunny_outlined, 'Placez-vous face à une source de lumière, sans contre-jour.'),
    (Icons.face_retouching_off, 'Visage dégagé : sans lunettes de soleil, casquette ni masque.'),
    (Icons.center_focus_strong_outlined, 'Tenez le téléphone à hauteur des yeux et regardez l’objectif.'),
    (Icons.person_outline, 'Soyez seul sur la photo.'),
  ];

  Future<void> _take(BuildContext context, WidgetRef ref) async {
    final failure = await ref
        .read(kycDraftProvider.notifier)
        .capture(_type, DocumentSide.front, CaptureSource.camera);
    if (failure != null && context.mounted) showMessage(context, failure.message);
  }

  Future<void> _send(BuildContext context, WidgetRef ref) async {
    final sent = await ref.read(kycUploadProvider.notifier).upload(_type);
    if (!sent || !context.mounted) return;
    showMessage(context, 'Selfie envoyé.');
    if (context.canPop()) context.pop(true);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final path = ref.watch(kycDraftProvider).of(_type).images[DocumentSide.front];
    final upload = ref.watch(kycUploadProvider);
    return FormScreen(
      title: _type.label,
      content: [
        const StepHeading(
          title: 'Prenez un selfie',
          subtitle: 'Nous comparons votre visage à la photo de votre pièce d’identité. '
              'Le selfie se prend en direct avec la caméra avant.',
        ),
        Center(child: _SelfiePreview(path: path)),
        const KycTips(tips: _tips),
        InfoNote('Formats acceptés : ${ref.watch(currentKycRequirementsProvider).formatsLabel(_type)}.'),
        KycUploadStatus(state: upload),
      ],
      actions: [
        if (path == null)
          PrimaryButton(label: 'Prendre mon selfie', onPressed: () => _take(context, ref))
        else ...[
          PrimaryButton(
            label: 'Envoyer mon selfie',
            isLoading: upload.isBusy,
            onPressed: () => _send(context, ref),
          ),
          SecondaryButton(label: 'Reprendre', onPressed: upload.isBusy ? null : () => _take(context, ref)),
        ],
      ],
    );
  }
}

class _SelfiePreview extends StatelessWidget {
  const _SelfiePreview({required this.path});

  final String? path;

  @override
  Widget build(BuildContext context) {
    final photo = path;
    return Container(
      width: AppSizes.kycSelfiePreview,
      height: AppSizes.kycSelfiePreview,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: context.tokens.surfaceMuted,
        border: Border.all(color: context.colors.primary, width: AppSizes.focusBorderWidth),
      ),
      child: photo == null
          ? Icon(Icons.face_outlined, size: AppSizes.statusBadge, color: context.tokens.iconMuted)
          : Semantics(
              image: true,
              label: 'Votre selfie',
              child: Image.file(
                File(photo),
                fit: BoxFit.cover,
                cacheWidth: (AppSizes.kycSelfiePreview * 3).round(),
                errorBuilder: (context, _, _) =>
                    Icon(Icons.face_outlined, size: AppSizes.statusBadge, color: context.tokens.iconMuted),
              ),
            ),
    );
  }
}
