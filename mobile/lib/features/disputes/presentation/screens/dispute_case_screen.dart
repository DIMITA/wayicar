import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/media/photo_capture.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/choice_tile.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../inspections/presentation/widgets/inspection_widgets.dart';
import '../../domain/dispute_models.dart';
import '../../domain/dispute_rules.dart';
import '../dispute_controllers.dart';
import '../widgets/dispute_widgets.dart';

/// One case (ECR-16): status, evidence, exchanges with the other party and Wayicar, decision.
class DisputeCaseScreen extends ConsumerWidget {
  const DisputeCaseScreen({super.key, required this.disputeId});

  final String disputeId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final dispute = ref.watch(disputeProvider(disputeId));
    return Scaffold(
      appBar: const AppHeader(title: 'Litige'),
      body: switch (dispute) {
        AsyncValue(:final value?) => RefreshIndicator(
          onRefresh: () => ref.read(disputeProvider(disputeId).notifier).refresh(),
          child: _Content(dispute: value),
        ),
        AsyncValue(:final error?) => ErrorView(
          message: error is AppFailure ? error.message : AppFailure.unknownMessage,
          onRetry: () => ref.invalidate(disputeProvider(disputeId)),
        ),
        _ => const LoadingView(),
      },
    );
  }
}

class _Content extends ConsumerStatefulWidget {
  const _Content({required this.dispute});

  final Dispute dispute;

  @override
  ConsumerState<_Content> createState() => _ContentState();
}

class _ContentState extends ConsumerState<_Content> {
  final _message = TextEditingController();
  final _answer = TextEditingController();
  bool _busy = false;
  AppFailure? _failure;

  DisputeController get _controller => ref.read(disputeProvider(widget.dispute.id).notifier);

  @override
  void dispose() {
    _message.dispose();
    _answer.dispose();
    super.dispose();
  }

  Future<void> _run(Future<AppFailure?> Function() action, {String? done}) async {
    setState(() {
      _busy = true;
      _failure = null;
    });
    final failure = await action();
    if (!mounted) return;
    setState(() {
      _busy = false;
      _failure = failure;
    });
    if (failure == null && done != null) showMessage(context, done);
  }

  Future<void> _send() async {
    if (_message.text.trim().isEmpty) return;
    await _run(() async {
      final failure = await _controller.sendMessage(_message.text);
      if (failure == null) _message.clear();
      return failure;
    });
  }

  Future<void> _answerInfo() async {
    if (_answer.text.trim().isEmpty) return;
    await _run(() => _controller.answerInfo(_answer.text), done: 'Complément envoyé à Wayicar.');
  }

  Future<void> _accept() async {
    final confirmed = await confirmAction(
      context,
      title: 'Accepter la décision ?',
      message: 'Elle s’appliquera dès que l’autre partie l’aura acceptée, ou à la fin du délai.',
      confirmLabel: 'Accepter',
    );
    if (confirmed && mounted) await _run(_controller.accept, done: 'Décision acceptée.');
  }

  Future<void> _appeal() async {
    final reason = await showReasonSheet(
      context,
      title: 'Contester la décision',
      message: 'L’administration Wayicar réexamine le dossier. Un seul recours est possible.',
      confirmLabel: 'Contester',
      hint: 'Ce qui vous semble inexact, les pièces à revoir…',
      minLength: disputeReasonMinLength,
    );
    if (reason != null && mounted) await _run(() => _controller.appeal(reason), done: 'Recours envoyé.');
  }

  Future<void> _addEvidence() async {
    final choice = await showModalBottomSheet<(EvidenceKind, CaptureSource)>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _EvidenceSheet(),
    );
    if (choice != null && mounted) {
      await _run(() => _controller.addEvidence(choice.$1, choice.$2));
    }
  }

  Future<void> _removeEvidence(DisputeEvidence evidence) async {
    final confirmed = await confirmAction(
      context,
      title: 'Retirer cette pièce ?',
      message: 'Elle n’apparaîtra plus dans le dossier.',
      confirmLabel: 'Retirer',
      isDestructive: true,
    );
    if (confirmed && mounted) await _run(() => _controller.removeEvidence(evidence.id));
  }

  @override
  Widget build(BuildContext context) {
    final dispute = widget.dispute;
    final offline = ref.watch(isOfflineProvider);
    VoidCallback? action(Future<void> Function() run) => offline || _busy ? null : () => run();
    final decision = dispute.decision;
    return ListView(
      padding: const EdgeInsets.all(AppSpacing.screenMargin),
      children: [
        SectionCard(child: DisputeHeader(dispute: dispute)),
        if (offline) ...[
          AppSpacing.gap12,
          const InfoNote('Connexion requise pour agir sur ce litige. Rien n’est envoyé hors ligne.'),
        ],
        if (_failure case final failure?) ...[AppSpacing.gap12, FailureMessage(failure.message)],
        if (dispute.infoRequest case final request?) ...[
          AppSpacing.gap16,
          SectionCard(
            title: 'Complément demandé',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(request.message, style: context.textStyles.bodyMedium),
                if (request.dueAt case final due?) ...[
                  AppSpacing.gap8,
                  Text(
                    'À envoyer avant le ${formatDateTime(due.toLocal())}',
                    style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                  ),
                ],
                if (dispute.can(DisputeUserAction.answerInfo)) ...[
                  AppSpacing.gap12,
                  AppTextField(
                    controller: _answer,
                    label: 'Votre réponse',
                    maxLines: 4,
                    minLines: 2,
                    maxLength: disputeMessageMaxLength,
                    textCapitalization: TextCapitalization.sentences,
                  ),
                  AppSpacing.gap8,
                  PrimaryButton(label: 'Envoyer le complément', isLoading: _busy, onPressed: action(_answerInfo)),
                ],
              ],
            ),
          ),
        ],
        if (decision != null) ...[
          AppSpacing.gap16,
          SectionCard(
            title: 'Décision de Wayicar',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                DecisionSummary(decision: decision, depositAmount: dispute.depositAmount),
                if (dispute.can(DisputeUserAction.acceptDecision)) ...[
                  AppSpacing.gap16,
                  PrimaryButton(label: 'Accepter la décision', onPressed: action(_accept)),
                ],
                if (dispute.can(DisputeUserAction.appeal)) ...[
                  AppSpacing.gap8,
                  SecondaryButton(label: 'Contester la décision', onPressed: action(_appeal)),
                ],
              ],
            ),
          ),
        ],
        AppSpacing.gap16,
        SectionCard(
          title: 'Pièces du dossier',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final evidence in dispute.evidence) ...[
                EvidenceTile(
                  evidence: evidence,
                  onRemove: evidence.mine && evidence.status != EvidenceStatus.validated && !offline && !_busy
                      ? () => _removeEvidence(evidence)
                      : null,
                ),
                AppSpacing.gap12,
              ],
              if (dispute.can(DisputeUserAction.addEvidence))
                SecondaryButton(label: 'Ajouter une pièce', isLoading: _busy, onPressed: action(_addEvidence)),
            ],
          ),
        ),
        AppSpacing.gap16,
        SectionCard(
          title: 'Échanges',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (dispute.messages.isEmpty)
                Text(
                  'Aucun message. Échangez ici avec l’autre partie et l’équipe Wayicar.',
                  style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
                ),
              for (final message in dispute.messages) ...[MessageBubble(message: message), AppSpacing.gap8],
              if (dispute.can(DisputeUserAction.message)) ...[
                AppSpacing.gap8,
                AppTextField(
                  controller: _message,
                  label: 'Votre message',
                  hint: 'Écrire un message…',
                  maxLines: 4,
                  minLines: 1,
                  maxLength: disputeMessageMaxLength,
                  textCapitalization: TextCapitalization.sentences,
                ),
                AppSpacing.gap8,
                PrimaryButton(label: 'Envoyer le message', onPressed: action(_send)),
              ],
            ],
          ),
        ),
        AppSpacing.gap16,
        SectionCard(
          title: 'Chronologie',
          child: DisputeTimeline(events: dispute.timeline),
        ),
      ],
    );
  }
}

class _EvidenceSheet extends StatefulWidget {
  const _EvidenceSheet();

  @override
  State<_EvidenceSheet> createState() => _EvidenceSheetState();
}

class _EvidenceSheetState extends State<_EvidenceSheet> {
  EvidenceKind _kind = EvidenceKind.photo;

  void _pick(CaptureSource source) => Navigator.of(context).pop((_kind, source));

  @override
  Widget build(BuildContext context) => SafeArea(
    child: SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Ajouter une pièce', style: context.textStyles.titleMedium),
          AppSpacing.gap8,
          Text(
            'Photo du véhicule, d’une facture ou d’une conversation. Elle sera vérifiée par Wayicar.',
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap16,
          for (final kind in EvidenceKind.uploadable) ...[
            ChoiceTile(label: kind.label, selected: _kind == kind, onTap: () => setState(() => _kind = kind)),
            AppSpacing.gap8,
          ],
          AppSpacing.gap8,
          PrimaryButton(label: 'Prendre une photo', onPressed: () => _pick(CaptureSource.camera)),
          AppSpacing.gap8,
          SecondaryButton(label: 'Choisir dans la galerie', onPressed: () => _pick(CaptureSource.gallery)),
        ],
      ),
    ),
  );
}
