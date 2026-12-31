import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/connectivity.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/spaced_cards.dart';
import '../../domain/contract_codes.dart';
import '../../domain/contract_models.dart';
import '../../domain/contract_rules.dart';
import '../contract_controllers.dart';
import '../widgets/contract_widgets.dart';
import '../widgets/signature_panel.dart';
import '../widgets/contract_shares_sheet.dart';

/// MFC-07A/B/E · a contract or an amendment: its exact text (the PDF's),
/// where the signatures stand, the PDF, and, at the end of the text, the
/// signature or the refusal. Readable offline once consulted.
class ContractDocumentScreen extends ConsumerWidget {
  const ContractDocumentScreen({super.key, required this.documentId});

  final String documentId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final document = ref.watch(contractDocumentProvider(documentId));
    final controller = ref.read(contractDocumentProvider(documentId).notifier);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: AppHeader(title: document.value?.value.summary.kind.label ?? 'Document'),
      body: SnapshotBody(
        value: document,
        onRefresh: controller.refresh,
        onRetry: () => ref.invalidate(contractDocumentProvider(documentId)),
        builder: (value) => spacedCards([
          _Header(document: value.summary),
          if (value.amendment case final amendment?) _AmendmentChanges(amendment: amendment),
          if (value.summary.can(ContractDocumentAction.sign))
            const InfoNote('Lisez le document jusqu’au bout : la signature se trouve en bas de page.'),
          _Text(document: value),
          _Files(document: value.summary),
          if (value.versions.length > 1) _Versions(current: value.summary, versions: value.versions),
          if (value.summary.can(ContractDocumentAction.sign))
            SignaturePanel(
              key: ValueKey(value.summary.sha256),
              document: value.summary,
              requirements: value.signature,
            ),
          if (value.summary.can(ContractDocumentAction.refuse)) _RefuseButton(document: value.summary),
        ]),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.document});

  final ContractDocumentSummary document;

  @override
  Widget build(BuildContext context) => SectionCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(document.title, style: context.textStyles.titleMedium),
        AppSpacing.gap4,
        Text(documentLabel(document), style: context.textStyles.bodySmall),
        Text(
          'Réservation ${document.bookingReference} · '
          '${generationReasonLabel(document.generationReason)} le ${formatDateTime(document.generatedAt.toLocal())}',
          style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
        ),
        AppSpacing.gap12,
        SignatureProgress(document: document),
      ],
    ),
  );
}

class _AmendmentChanges extends StatelessWidget {
  const _AmendmentChanges({required this.amendment});

  final ContractAmendment amendment;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Ce que l’avenant modifie',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(amendmentKindLabel(amendment.kind), style: context.textStyles.labelLarge),
        if (amendment.note case final note? when note.isNotEmpty) Text(note, style: context.textStyles.bodySmall),
        for (final change in amendment.changes) ...[
          AppSpacing.gap8,
          Text(change.label, style: context.textStyles.labelMedium),
          Text('Avant : ${change.before}', style: context.textStyles.bodySmall),
          Text('Après : ${change.after}', style: context.textStyles.bodyMedium),
        ],
      ],
    ),
  );
}

/// The exact text of the PDF, with its fingerprint: the one signed.
class _Text extends StatelessWidget {
  const _Text({required this.document});

  final ContractDocument document;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Texte du document',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final section in document.sections) ...[
          Text(section.title, style: context.textStyles.titleSmall),
          AppSpacing.gap4,
          Text(section.body, style: context.textStyles.bodyMedium),
          AppSpacing.gap16,
        ],
        Text(
          'Empreinte SHA-256 de cette version : ${document.summary.sha256}',
          style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
        ),
      ],
    ),
  );
}

/// The PDF (presented or sealed) and the proof file.
class _Files extends ConsumerStatefulWidget {
  const _Files({required this.document});

  final ContractDocumentSummary document;

  @override
  ConsumerState<_Files> createState() => _FilesState();
}

class _FilesState extends ConsumerState<_Files> {
  PdfVariant? _downloading;

  Future<void> _download(PdfVariant variant) async {
    setState(() => _downloading = variant);
    final (path, failure) = await ref.read(contractDocumentProvider(widget.document.id).notifier).downloadPdf(variant);
    if (!mounted) return;
    setState(() => _downloading = null);
    showMessage(
      context,
      failure?.message ?? 'PDF enregistré dans les documents de l’application : ${path!.split('/').last}',
    );
  }

  @override
  Widget build(BuildContext context) {
    final document = widget.document;
    final online = !ref.watch(isOfflineProvider);
    final downloadable =
        document.can(ContractDocumentAction.download) && document.integrityStatus != IntegrityStatus.anomaly;
    return SectionCard(
      title: 'Documents',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (downloadable) ...[
            if (document.signedSha256 != null) ...[
              SecondaryButton(
                label: 'Télécharger le PDF signé',
                isLoading: _downloading == PdfVariant.signed,
                onPressed: online && _downloading == null ? () => _download(PdfVariant.signed) : null,
              ),
              AppSpacing.gap8,
            ],
            SecondaryButton(
              label: document.signedSha256 == null ? 'Télécharger le PDF' : 'Télécharger le document présenté',
              isLoading: _downloading == PdfVariant.original,
              onPressed: online && _downloading == null ? () => _download(PdfVariant.original) : null,
            ),
            if (!online) ...[
              AppSpacing.gap8,
              Text('Le téléchargement nécessite une connexion.', style: context.textStyles.bodySmall),
            ],
            AppSpacing.gap8,
          ],
          if (downloadable) ...[
            SecondaryButton(label: 'Partager un lien', onPressed: online ? () => showContractShares(context, document.id) : null),
            AppSpacing.gap8,
          ],
          GhostButton(
            label: 'Voir la preuve et l’intégrité',
            onPressed: () => context.push(AppRoutes.contractProof(document.id)),
          ),
          if (document.retentionUntil case final until?)
            Text('Conservé jusqu’au ${formatDay(until.toLocal())}.', style: context.textStyles.bodySmall),
        ],
      ),
    );
  }
}

class _Versions extends StatelessWidget {
  const _Versions({required this.current, required this.versions});

  final ContractDocumentSummary current;
  final List<ContractVersion> versions;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Versions',
    child: Material(
      type: MaterialType.transparency,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final version in versions)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text('Version ${version.version} · ${version.status.label}'),
              subtitle: Text(
                '${generationReasonLabel(version.generationReason)} le ${formatDateTime(version.generatedAt.toLocal())}',
              ),
              trailing: version.id == current.id ? const Text('Affichée') : null,
              onTap: version.id == current.id ? null : () => context.push(AppRoutes.contractDocument(version.id)),
            ),
        ],
      ),
    ),
  );
}

class _RefuseButton extends ConsumerStatefulWidget {
  const _RefuseButton({required this.document});

  final ContractDocumentSummary document;

  @override
  ConsumerState<_RefuseButton> createState() => _RefuseButtonState();
}

class _RefuseButtonState extends ConsumerState<_RefuseButton> {
  bool _sending = false;

  Future<void> _refuse() async {
    final answer = await showRefusalSheet(context);
    if (answer == null || !mounted) return;
    setState(() => _sending = true);
    final failure = await ref.read(contractDocumentProvider(widget.document.id).notifier).refuse(answer.reason);
    if (!mounted) return;
    setState(() => _sending = false);
    showMessage(context, failure?.message ?? 'Refus enregistré. Les deux parties sont prévenues.');
  }

  @override
  Widget build(BuildContext context) {
    final online = !ref.watch(isOfflineProvider);
    return DangerButton(label: 'Refuser de signer', isLoading: _sending, onPressed: online ? _refuse : null);
  }
}
