import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/contract_codes.dart';
import '../../domain/contract_models.dart';
import '../contract_controllers.dart';

/// MFC-07G · the simplified proof file of the parties, with fingerprints
/// recomputed now by the API. Needs the network: nothing is cached.
class ContractProofScreen extends ConsumerWidget {
  const ContractProofScreen({super.key, required this.documentId});

  final String documentId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final integrity = ref.watch(contractIntegrityProvider(documentId));
    final proof = ref.watch(contractProofProvider(documentId));
    void retry() {
      ref.invalidate(contractIntegrityProvider(documentId));
      ref.invalidate(contractProofProvider(documentId));
    }

    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Preuve et intégrité'),
      body: switch ((integrity, proof)) {
        (AsyncData(value: final integrity), AsyncData(value: final proof)) => ListView(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.screenMargin,
            AppSpacing.s16,
            AppSpacing.screenMargin,
            AppSpacing.s32,
          ),
          children: [
            _Integrity(integrity: integrity),
            AppSpacing.gap16,
            _Parties(proof: proof),
            AppSpacing.gap16,
            _Signatures(proof: proof),
            AppSpacing.gap16,
            _Journal(proof: proof),
          ],
        ),
        (AsyncError(:final error), _) || (_, AsyncError(:final error)) => ErrorView(
          message: error is AppFailure ? error.message : AppFailure.unknownMessage,
          onRetry: retry,
        ),
        _ => const LoadingView(),
      },
    );
  }
}

class _Fingerprint extends StatelessWidget {
  const _Fingerprint(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: AppSpacing.s8),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: context.textStyles.labelMedium),
        SelectableText(value, style: context.textStyles.bodySmall),
      ],
    ),
  );
}

class _Integrity extends StatelessWidget {
  const _Integrity({required this.integrity});

  final ContractIntegrity integrity;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Intégrité',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: StatusBadge(label: integrity.status.label, tone: integrity.status.tone),
        ),
        AppSpacing.gap8,
        Text(
          integrity.status == IntegrityStatus.anomaly
              ? 'Le fichier ne correspond plus à son empreinte : le document est bloqué et le départ est bloqué. '
                    'Le support Wayicar est prévenu.'
              : 'Les empreintes recalculées correspondent aux fichiers conservés.',
          style: context.textStyles.bodyMedium,
        ),
        Text(
          'Vérifiée le ${formatDateTime(integrity.checkedAt.toLocal())}',
          style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
        ),
        _Fingerprint('Empreinte SHA-256 du document présenté', integrity.originalSha256),
        if (integrity.signedSha256 case final signed?) _Fingerprint('Empreinte SHA-256 du PDF signé', signed),
      ],
    ),
  );
}

class _Parties extends StatelessWidget {
  const _Parties({required this.proof});

  final ContractProof proof;

  String _verified(bool verified) => verified ? 'identité vérifiée' : 'identité non vérifiée';

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Parties',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Locataire : ${proof.renterName}, ${_verified(proof.renterVerified)}',
          style: context.textStyles.bodyMedium,
        ),
        Text(
          'Propriétaire : ${proof.ownerName}, ${_verified(proof.ownerVerified)}',
          style: context.textStyles.bodyMedium,
        ),
      ],
    ),
  );
}

class _Signatures extends StatelessWidget {
  const _Signatures({required this.proof});

  final ContractProof proof;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Signatures',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (proof.signatures.isEmpty) Text('Aucune signature pour l’instant.', style: context.textStyles.bodyMedium),
        for (final signature in proof.signatures) ...[
          Text('${signature.party?.label ?? 'Partie'} : ${signature.signerName}', style: context.textStyles.labelLarge),
          Text('Le ${formatDateTime(signature.signedAt.toLocal())}', style: context.textStyles.bodySmall),
          Text(authenticationMethodLabel(signature.method), style: context.textStyles.bodySmall),
          AppSpacing.gap8,
        ],
        if (proof.sealedAt case final sealed?)
          Text('Scellé le ${formatDateTime(sealed.toLocal())}', style: context.textStyles.bodySmall),
        if (proof.retentionUntil case final until?)
          Text('Conservé jusqu’au ${formatDay(until)}', style: context.textStyles.bodySmall),
      ],
    ),
  );
}

class _Journal extends StatelessWidget {
  const _Journal({required this.proof});

  final ContractProof proof;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Journal',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final event in proof.events)
          Padding(
            padding: const EdgeInsets.only(bottom: AppSpacing.s8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(contractEventLabel(event.type), style: context.textStyles.labelMedium),
                Text(
                  [formatDateTime(event.occurredAt.toLocal()), ?event.actor?.label].join(' · '),
                  style: context.textStyles.bodySmall,
                ),
              ],
            ),
          ),
      ],
    ),
  );
}
