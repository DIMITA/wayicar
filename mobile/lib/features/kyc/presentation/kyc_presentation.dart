import 'package:flutter/material.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_icons.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_formats.dart';
import '../domain/kyc_document.dart';
import '../domain/kyc_file.dart';
import '../domain/kyc_requirements.dart';
import '../domain/kyc_status.dart';

enum KycTone { success, info, warning, danger }

extension KycToneColors on KycTone {
  Color background(BuildContext context) => switch (this) {
        KycTone.success => context.tokens.brandSoft,
        KycTone.info => context.tokens.infoSoft,
        KycTone.warning => context.tokens.warningSoft,
        KycTone.danger => context.tokens.dangerSoft,
      };

  Color foreground(BuildContext context) => switch (this) {
        KycTone.success => context.colors.primary,
        KycTone.info => context.tokens.info,
        KycTone.warning => context.tokens.warning,
        KycTone.danger => context.tokens.danger,
      };
}

@immutable
class KycStatusPresentation {
  const KycStatusPresentation({
    required this.tone,
    required this.icon,
    required this.title,
    required this.message,
  });

  final KycTone tone;
  final IconData icon;
  final String title;
  final String message;
}

String _waitingMessage(KycRequirements requirements) =>
    'Un membre de l’équipe Wayicar examine vos documents. Réponse sous ${requirements.reviewSlaHours} h. '
    'Vous recevrez un SMS et un e-mail dès la décision.';
const _supportMessage = 'Contactez le support Wayicar si vous pensez qu’il s’agit d’une erreur.';

KycStatusPresentation presentStatus(KycFile file, {KycRequirements requirements = KycRequirements.defaults}) =>
    switch (file.status) {
      KycStatus.notStarted => KycStatusPresentation(
          tone: KycTone.info,
          icon: Icons.badge_outlined,
          title: 'Vérifiez votre identité',
          message: 'Pour réserver ou publier un véhicule, nous vérifions l’identité de chaque membre. '
              'Préparez ${_documentList(file.requiredDocuments)}. Comptez environ 5 minutes.',
        ),
      KycStatus.inProgress || KycStatus.manualReview => KycStatusPresentation(
          tone: KycTone.info,
          icon: Icons.hourglass_top,
          title: 'Dossier en cours d’examen',
          message: _waitingMessage(requirements),
        ),
      KycStatus.appealPending => const KycStatusPresentation(
          tone: KycTone.info,
          icon: Icons.hourglass_top,
          title: 'Recours en cours d’examen',
          message: 'Votre contestation a bien été reçue. Un administrateur réexamine votre dossier. '
              'Vous recevrez un SMS et un e-mail dès la décision.',
        ),
      KycStatus.infoRequired => const KycStatusPresentation(
          tone: KycTone.warning,
          icon: Icons.info_outline,
          title: 'Compléments demandés',
          message: 'Remplacez les documents indiqués ci-dessous, puis transmettez à nouveau votre dossier.',
        ),
      KycStatus.verified => KycStatusPresentation(
          tone: KycTone.success,
          icon: Icons.verified_outlined,
          title: 'Identité vérifiée',
          message: file.canSupplement
              ? 'Votre identité reste vérifiée. Ajoutez le document manquant pour profiter de tout Wayicar.'
              : file.expiresOn == null
              ? 'Vous pouvez réserver et publier des véhicules.'
              : 'Vous pouvez réserver et publier des véhicules. '
                  'Vos documents sont valables jusqu’au ${formatShortDate(file.expiresOn!)}.',
        ),
      KycStatus.suspended => const KycStatusPresentation(
          tone: KycTone.danger,
          icon: Icons.pause_circle_outline,
          title: 'Vérification suspendue',
          message: 'Notre équipe a suspendu votre vérification : vous ne pouvez plus réserver ni publier '
              'pour le moment. Contactez le support Wayicar pour en savoir plus.',
        ),
      KycStatus.expired => const KycStatusPresentation(
          tone: KycTone.warning,
          icon: Icons.event_busy_outlined,
          title: 'Document expiré',
          message: 'Envoyez un document en cours de validité pour retrouver l’accès aux réservations '
              'et aux annonces.',
        ),
      KycStatus.rejected => KycStatusPresentation(
          tone: KycTone.danger,
          icon: Icons.cancel_outlined,
          title: 'Vérification refusée',
          message: file.rejection?.message ?? 'Votre dossier n’a pas pu être validé.',
        ),
      KycStatus.revoked => const KycStatusPresentation(
          tone: KycTone.danger,
          icon: Icons.remove_moderator_outlined,
          title: 'Vérification retirée',
          message: 'Votre vérification a été retirée. Envoyez à nouveau tous vos documents '
              'pour la retrouver.',
        ),
      KycStatus.rejectedFinal => KycStatusPresentation(
          tone: KycTone.danger,
          icon: Icons.block,
          title: 'Refus définitif',
          message: '${file.rejection?.message ?? 'Votre dossier ne peut pas être validé.'} $_supportMessage',
        ),
    };

enum KycHubAction { start, resume, review, none }

KycHubAction primaryActionOf(KycFile file, DateTime now) {
  if (!file.canUploadAt(now)) return KycHubAction.none;
  if (file.canSubmit) return KycHubAction.review;
  if (file.documentsToProvide.isEmpty) return KycHubAction.none;
  return file.status == KycStatus.notStarted && file.documents.isEmpty
      ? KycHubAction.start
      : KycHubAction.resume;
}

bool canAppeal(KycFile file, DateTime now) =>
    file.status == KycStatus.rejected &&
    file.appeal.allowed &&
    (file.appeal.deadline == null || file.appeal.deadline!.isAfter(now));

/// First screen of the journey of [type].
String routeFor(KycDocumentType type) => switch (type) {
      KycDocumentType.identity => AppRoutes.kycIdentity,
      KycDocumentType.drivingLicence => AppRoutes.kycLicencePhotos,
      KycDocumentType.selfie => AppRoutes.kycSelfie,
    };

String iconFor(KycDocumentType type) => switch (type) {
      KycDocumentType.identity => AppIcons.identite,
      KycDocumentType.drivingLicence => AppIcons.car,
      KycDocumentType.selfie => AppIcons.user,
    };

/// Second line of a document in the checklist (Figma 07b).
String hintFor(KycDocumentType type) => switch (type) {
      KycDocumentType.identity => 'CNI, passeport ou carte biométrique',
      KycDocumentType.drivingLicence => 'Recto et verso, en cours de validité',
      KycDocumentType.selfie => 'Pour confirmer que c’est bien vous',
    };

/// Button that opens the journey of the next document (Figma 07b).
String addLabelFor(KycDocumentType type) => switch (type) {
      KycDocumentType.identity => 'Ajouter ma pièce d’identité',
      KycDocumentType.drivingLicence => 'Ajouter mon permis',
      KycDocumentType.selfie => 'Ajouter mon selfie',
    };

String progressLabel(KycDocumentType type, DocumentProgress progress) => switch (progress) {
      DocumentProgress.toAdd => 'Ajouter',
      DocumentProgress.ready => type == KycDocumentType.identity ? 'Ajoutée' : 'Ajouté',
      _ => progress.label,
    };

String _documentList(List<KycDocumentType> types) {
  final names = [
    for (final type in types)
      switch (type) {
        KycDocumentType.identity => 'votre pièce d’identité',
        KycDocumentType.drivingLicence => 'votre permis de conduire',
        KycDocumentType.selfie => 'un selfie',
      },
  ];
  if (names.length < 2) return names.join();
  return '${names.sublist(0, names.length - 1).join(', ')} et ${names.last}';
}
