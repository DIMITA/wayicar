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
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: KycHubScreen.title),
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

class _HubContent extends ConsumerWidget {
  const _HubContent({required this.file});

  final KycFile file;

  void _open(BuildContext context, KycDocumentType type) => context.push(routeFor(type));

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final now = ref.watch(clockProvider)();
    final draft = ref.watch(kycDraftProvider);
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
                KycStatusCard(
                  presentation: presentStatus(file, requirements: ref.watch(currentKycRequirementsProvider)),
                ),
                ..._notes(now).expand((note) => [AppSpacing.gap12, note]),
                AppSpacing.gap24,
                Text('Documents demandés', style: context.textStyles.titleMedium),
                AppSpacing.gap8,
                KycDocumentChecklist(
                  file: file,
                  draft: draft,
                  canEdit: file.canUploadAt(now),
                  onOpen: (type) => _open(context, type),
                ),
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
      if (file.status == KycStatus.infoRequired && file.userMessage != null)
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
    final buttons = [
      switch (action) {
        KycHubAction.start => PrimaryButton(
            label: 'Commencer',
            onPressed: () => onOpen(file.documentsToProvide.first),
          ),
        KycHubAction.resume => PrimaryButton(
            label: 'Continuer',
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
          for (final (index, button) in buttons.indexed) ...[if (index > 0) AppSpacing.gap8, button],
        ],
      ),
    );
  }
}
