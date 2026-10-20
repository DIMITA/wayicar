import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/result.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/deadline_countdown.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/offline_copy_note.dart';
import '../../../../shared/widgets/outlined_tile.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../data/contracts_providers.dart';
import '../../domain/contract_codes.dart';
import '../../domain/contract_models.dart';
import '../../domain/contract_rules.dart';
import '../contract_controllers.dart';

class ContractStatusBadge extends StatelessWidget {
  const ContractStatusBadge(this.status, {super.key});

  final ContractStatus status;

  @override
  Widget build(BuildContext context) => StatusBadge(label: status.label, tone: status.tone);
}

/// « Signé par le propriétaire, Koffi Mensah, le 19 oct. 2026 à 11h30 ».
String signatureLine(ContractSignature signature) {
  final party = signature.party?.inSentence ?? 'une partie';
  final name = signature.signerName.isEmpty ? '' : ', ${signature.signerName},';
  return 'Signé par $party$name le ${formatDateTime(signature.signedAt.toLocal())}';
}

/// Status, who signed, and the deadline of one document.
class SignatureProgress extends StatelessWidget {
  const SignatureProgress({super.key, required this.document});

  final ContractDocumentSummary document;

  @override
  Widget build(BuildContext context) {
    final deadline = signatureDeadlineOf(document);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(alignment: Alignment.centerLeft, child: ContractStatusBadge(document.status)),
        AppSpacing.gap8,
        Text(signatureStateLabel(document), style: context.textStyles.bodyMedium),
        for (final signature in document.signatures) ...[
          AppSpacing.gap4,
          Text(signatureLine(signature), style: context.textStyles.bodySmall),
        ],
        if (document.refusalReason case final reason? when reason.isNotEmpty) ...[
          AppSpacing.gap4,
          Text('Motif du refus : « $reason »', style: context.textStyles.bodySmall),
        ],
        if (document.integrityStatus == IntegrityStatus.anomaly) ...[
          AppSpacing.gap8,
          const FailureMessage(
            'Anomalie d’intégrité détectée : le document est bloqué et le départ impossible. '
            'Le support Wayicar est prévenu.',
          ),
        ],
        if (deadline != null) ...[
          AppSpacing.gap8,
          DeadlineCountdown(deadline: deadline, label: 'Signature attendue sous'),
        ],
      ],
    );
  }
}

/// One document in a list: number, version, status, signatures.
class ContractDocumentTile extends StatelessWidget {
  const ContractDocumentTile({super.key, required this.document, required this.onTap, this.showBooking = false});

  final ContractDocumentSummary document;
  final VoidCallback onTap;
  final bool showBooking;

  @override
  Widget build(BuildContext context) => OutlinedTile(
    onTap: onTap,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(documentLabel(document), style: context.textStyles.titleSmall),
        if (showBooking)
          Text(
            'Réservation ${document.bookingReference} · ${document.role?.label ?? ''}',
            style: context.textStyles.bodySmall,
          ),
        Text(
          'Généré le ${formatDateTime(document.generatedAt.toLocal())}',
          style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
        ),
        AppSpacing.gap8,
        SignatureProgress(document: document),
      ],
    ),
  );
}

/// « Contrat de location » of a booking (MFC-07A): its documents and the
/// way to the one to sign. The departure needs them all signed.
class BookingContractCard extends ConsumerWidget {
  const BookingContractCard({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final contract = ref.watch(bookingContractProvider(bookingId));
    return SectionCard(
      title: 'Contrat de location',
      child: switch (contract) {
        AsyncData(value: final snapshot) => _ContractBody(contract: snapshot.value, savedAt: snapshot.savedAt),
        AsyncError(:final error) => _ContractUnavailable(
          failure: error is AppFailure ? error : null,
          onRetry: () => ref.invalidate(bookingContractProvider(bookingId)),
        ),
        _ => const Padding(padding: EdgeInsets.all(AppSpacing.s16), child: LoadingView()),
      },
    );
  }
}

class _ContractBody extends StatelessWidget {
  const _ContractBody({required this.contract, required this.savedAt});

  final BookingContract contract;
  final DateTime? savedAt;

  @override
  Widget build(BuildContext context) {
    final toSign = documentToSign(contract);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt), AppSpacing.gap12],
        if (!contract.fullySigned) ...[
          const InfoNote('Le départ exige le contrat et ses avenants signés par les deux parties.'),
          AppSpacing.gap12,
        ],
        if (toSign != null) ...[
          PrimaryButton(
            label: toSign.kind == ContractKind.amendment ? 'Lire et signer l’avenant' : 'Lire et signer le contrat',
            onPressed: () => context.push(AppRoutes.contractDocument(toSign.id)),
          ),
          AppSpacing.gap12,
        ],
        for (final document in contract.documents) ...[
          ContractDocumentTile(document: document, onTap: () => context.push(AppRoutes.contractDocument(document.id))),
          AppSpacing.gap8,
        ],
      ],
    );
  }
}

class _ContractUnavailable extends StatelessWidget {
  const _ContractUnavailable({required this.failure, required this.onRetry});

  final AppFailure? failure;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final message = switch (failure?.code) {
      'CONTRACT_NOT_AVAILABLE' => 'Le contrat sera disponible dès la confirmation du paiement.',
      'CONTRACT_GENERATION_FAILED' =>
        '${failure!.message} Votre réservation reste confirmée : Wayicar réessaie automatiquement.',
      _ => failure?.message ?? AppFailure.unknownMessage,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(message, style: context.textStyles.bodyMedium),
        if (failure?.code != 'CONTRACT_NOT_AVAILABLE') ...[
          AppSpacing.gap8,
          GhostButton(label: 'Réessayer', onPressed: onRetry),
        ],
      ],
    );
  }
}

/// Check-in refused for want of signatures (`CONTRACT_NOT_SIGNED`): goes
/// straight to the document that blocks the departure.
class OpenBlockingContractButton extends ConsumerStatefulWidget {
  const OpenBlockingContractButton({super.key, required this.bookingId});

  final String bookingId;

  @override
  ConsumerState<OpenBlockingContractButton> createState() => _OpenBlockingContractButtonState();
}

class _OpenBlockingContractButtonState extends ConsumerState<OpenBlockingContractButton> {
  bool _loading = false;

  Future<void> _open() async {
    setState(() => _loading = true);
    final result = await ref.read(contractsRepositoryProvider).bookingContract(widget.bookingId);
    if (!mounted) return;
    setState(() => _loading = false);
    switch (result) {
      case Success(:final value):
        final document = documentToFollow(value);
        if (document == null) {
          showMessage(context, 'Le contrat est désormais signé par les deux parties : renvoyez les relevés.');
          return;
        }
        unawaited(context.push(AppRoutes.contractDocument(document.id)));
      case Failure(:final failure):
        showMessage(context, failure.message);
    }
  }

  @override
  Widget build(BuildContext context) =>
      SecondaryButton(label: 'Ouvrir le contrat à signer', isLoading: _loading, onPressed: _open);
}
