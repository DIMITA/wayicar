import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/kyc_document.dart';
import '../../domain/kyc_file.dart';
import '../../domain/kyc_status.dart';
import '../kyc_controller.dart';
import '../kyc_draft_controller.dart';
import '../kyc_presentation.dart';
import '../kyc_requirements_controller.dart';
import '../widgets/kyc_cards.dart';

/// MFC-02 entry point: status of the file, documents to provide and the next
/// step for every status of the contract.
class KycHubScreen extends ConsumerStatefulWidget {
  const KycHubScreen({super.key});

  static const title = 'Vérification d’identité';

  /// Figma 07b, once the driving licence is asked for.
  static const driverTitle = 'Profil conducteur';

  @override
  ConsumerState<KycHubScreen> createState() => _KycHubScreenState();
}

class _KycHubScreenState extends ConsumerState<KycHubScreen> {
  @override
  void initState() {
    super.initState();
    // The file outlives the screen: reopened, it shows the known file and
    // fetches the decision taken meanwhile.
    if (ref.read(kycControllerProvider).hasValue) ref.read(kycControllerProvider.notifier).refresh();
  }

  @override
  Widget build(BuildContext context) {
    final file = ref.watch(kycControllerProvider);
    return Scaffold(
      appBar: AppHeader(title: _isDriver(file.value) ? KycHubScreen.driverTitle : KycHubScreen.title),
      body: SafeArea(
        top: false,
        child: switch (file) {
          AsyncValue(:final value?) => _HubContent(file: value),
          AsyncValue(:final error?) => ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(kycControllerProvider),
            ),
          _ => const LoadingView(),
        },
      ),
    );
  }
}

bool _isDriver(KycFile? file) => file?.requiredDocuments.contains(KycDocumentType.drivingLicence) ?? false;

class _HubContent extends ConsumerWidget {
  const _HubContent({required this.file});

  final KycFile file;

  void _open(BuildContext context, KycDocumentType type) => context.push(routeFor(type));

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final now = ref.watch(clockProvider)();
    final draft = ref.watch(kycDraftProvider);
    final requirements = ref.watch(currentKycRequirementsProvider);
    final action = primaryActionOf(file, now);
    final appeal = canAppeal(file, now);
    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: ref.read(kycControllerProvider.notifier).refresh,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.screenMargin,
                AppSpacing.s8,
                AppSpacing.screenMargin,
                AppSpacing.s24,
              ),
              children: [
                if (file.status == KycStatus.notStarted)
                  _Heading(isDriver: _isDriver(file), reviewHours: requirements.reviewSlaHours)
                else
                  KycStatusCard(presentation: presentStatus(file, requirements: requirements)),
                ..._notes(now).expand((note) => [AppSpacing.gap12, note]),
                AppSpacing.gap20,
                KycDocumentChecklist(
                  file: file,
                  draft: draft,
                  canEdit: file.canUploadAt(now),
                  onOpen: (type) => _open(context, type),
                ),
                AppSpacing.gap20,
                const KycPrivacyNote(),
              ],
            ),
          ),
        ),
        _Actions(file: file, action: action, canAppeal: appeal, onOpen: (type) => _open(context, type)),
      ],
    );
  }

  List<Widget> _notes(DateTime now) {
    final submittedAt = file.submittedAt;
    final lockedUntil = file.lockedUntil;
    final deadline = file.appeal.deadline;
    return [
      if (file.status.isAwaitingDecision && submittedAt != null)
        KycNote(
          tone: KycTone.info,
          icon: Icons.schedule,
          message: 'Transmis le ${formatDateTime(submittedAt.toLocal())}.',
        ),
      if ((file.status == KycStatus.infoRequired || file.canSupplement) && file.userMessage != null)
        KycNote(
          tone: KycTone.warning,
          icon: Icons.chat_bubble_outline,
          title: 'Message de l’équipe Wayicar',
          message: file.userMessage!,
        ),
      if (file.status == KycStatus.rejected)
        KycNote(
          tone: KycTone.info,
          message: canAppeal(file, now) && deadline != null
              ? 'Vous pouvez envoyer de nouveaux documents, ou contester ce refus jusqu’au '
                  '${formatShortDate(deadline.toLocal())}.'
              : 'Vous pouvez envoyer de nouveaux documents puis transmettre à nouveau votre dossier.',
        ),
      if (file.isLockedAt(now) && lockedUntil != null)
        KycNote(
          tone: KycTone.warning,
          icon: Icons.lock_clock_outlined,
          message: 'Trop de tentatives ont échoué. Vous pourrez envoyer de nouveaux documents à partir '
              'du ${formatDateTime(lockedUntil.toLocal())}.',
        ),
    ];
  }
}

class _Actions extends StatelessWidget {
  const _Actions({
    required this.file,
    required this.action,
    required this.canAppeal,
    required this.onOpen,
  });

  final KycFile file;
  final KycHubAction action;
  final bool canAppeal;
  final ValueChanged<KycDocumentType> onOpen;

  @override
  Widget build(BuildContext context) {
    final isFirstFile = file.status == KycStatus.notStarted;
    final buttons = [
      switch (action) {
        KycHubAction.start || KycHubAction.resume => PrimaryButton(
            label: isFirstFile ? addLabelFor(file.documentsToProvide.first) : 'Continuer',
            onPressed: () => onOpen(file.documentsToProvide.first),
          ),
        KycHubAction.review => PrimaryButton(
            label: 'Vérifier et transmettre',
            onPressed: () => context.push(AppRoutes.kycReview),
          ),
        KycHubAction.none => null,
      },
      if (canAppeal)
        SecondaryButton(label: 'Contester ce refus', onPressed: () => context.push(AppRoutes.kycAppeal)),
      if (isFirstFile && context.canPop())
        GhostButton(label: 'Continuer, je finirai plus tard', onPressed: context.pop),
    ].nonNulls.toList();
    if (buttons.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        AppSpacing.screenMargin,
        AppSpacing.s8,
        AppSpacing.screenMargin,
        AppSpacing.s8,
      ),
      child: Column(
        children: [
          if (isFirstFile && _isDriver(file)) ...[
            Text(
              'Vous pourrez réserver dès que votre profil sera validé.',
              textAlign: TextAlign.center,
              style: context.textStyles.bodySmall,
            ),
            AppSpacing.gap8,
          ],
          for (final (index, button) in buttons.indexed) ...[if (index > 0) AppSpacing.gap8, button],
        ],
      ),
    );
  }
}

/// « Titre » (Figma 07b).
class _Heading extends StatelessWidget {
  const _Heading({required this.isDriver, required this.reviewHours});

  final bool isDriver;
  final int reviewHours;

  @override
  Widget build(BuildContext context) => StepHeading(
        title: 'Une vérification, une seule fois',
        subtitle: '${isDriver ? 'Les propriétaires confient leur véhicule à des conducteurs vérifiés.' : 'Les conducteurs louent à des propriétaires vérifiés.'} '
            'Validation en moins de $reviewHours\u00a0h.',
      );
}
