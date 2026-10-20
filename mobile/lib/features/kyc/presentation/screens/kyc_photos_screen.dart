import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../data/kyc_photo_capture.dart';
import '../../domain/kyc_document.dart';
import '../../domain/kyc_fields.dart';
import '../../domain/kyc_requirements.dart';
import '../kyc_draft_controller.dart';
import '../kyc_requirements_controller.dart';
import '../widgets/kyc_cards.dart';
import '../widgets/kyc_upload_widgets.dart';

/// MFC-02A/B: photos of each side of the identity document or the licence.
/// Photos are saved in the draft as soon as they are taken.
class KycPhotosScreen extends ConsumerWidget {
  const KycPhotosScreen({super.key, required this.type});

  final KycDocumentType type;

  static const _tips = [
    (Icons.crop_free, 'Posez le document à plat, les quatre coins bien visibles.'),
    (Icons.wb_sunny_outlined, 'Placez-vous à la lumière du jour, sans flash ni reflet.'),
    (Icons.center_focus_strong_outlined, 'Vérifiez que le texte est net et lisible.'),
    (Icons.palette_outlined, 'Photographiez l’original en couleur, pas une photocopie.'),
  ];

  String get _detailsRoute =>
      type == KycDocumentType.identity ? AppRoutes.kycIdentityDetails : AppRoutes.kycLicenceDetails;

  static String _sideLabel(DocumentSide side, IdentityDocumentKind? kind) =>
      kind?.needsBack == false ? 'Page avec votre photo' : side.label;

  Future<void> _capture(BuildContext context, WidgetRef ref, DocumentSide side, CaptureSource source) async {
    final failure = await ref.read(kycDraftProvider.notifier).capture(type, side, source);
    if (failure != null && context.mounted) showMessage(context, failure.message);
  }

  Future<void> _continue(BuildContext context) async {
    final sent = await context.push<bool>(_detailsRoute);
    if (sent == true && context.mounted && context.canPop()) context.pop(true);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final document = ref.watch(kycDraftProvider).of(type);
    final kind = IdentityDocumentKind.fromApi(document.fields[KycFields.kind]);
    final sides = sidesFor(type, kind: kind);
    final complete = sides.every(document.images.containsKey);
    return FormScreen(
      title: kind?.label ?? type.label,
      content: [
        const StepHeading(
          title: 'Photographiez votre document',
          subtitle: 'Un opérateur doit pouvoir tout lire : une photo floue retarde la vérification.',
        ),
        const KycTips(tips: _tips),
        for (final side in sides)
          KycPhotoSlot(
            label: _sideLabel(side, kind),
            path: document.images[side],
            onCamera: () => _capture(context, ref, side, CaptureSource.camera),
            onGallery: () => _capture(context, ref, side, CaptureSource.gallery),
          ),
        InfoNote(documentFormatsNote(ref.watch(currentKycRequirementsProvider), type)),
      ],
      actions: [
        PrimaryButton(label: 'Continuer', onPressed: complete ? () => _continue(context) : null),
      ],
    );
  }
}

/// Formats of the API, and what the app sends: photos, compressed. A PDF
/// accepted by the API cannot be picked yet (no file picker without a new
/// native plugin).
String documentFormatsNote(KycRequirements requirements, KycDocumentType type) {
  final formats = 'Formats acceptés : ${requirements.formatsLabel(type)}.';
  const photos = ' Vos photos sont compressées avant l’envoi pour économiser vos données.';
  if (!requirements.acceptsPdf(type)) return '$formats$photos';
  return '$formats$photos L’envoi d’un PDF n’est pas encore possible depuis l’application : photographiez le document.';
}
