import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/network/result.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/data/json_api.dart';
import '../../../../shared/widgets/async_body.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../data/contracts_providers.dart';
import '../../domain/contract_models.dart';

final _sharesProvider = FutureProvider.autoDispose.family<List<ContractShare>, String>(
  (ref, documentId) async => unwrap(await ref.watch(contractsRepositoryProvider).shares(documentId)),
);

/// MFC-07E: links that let someone without an account read the document.
Future<void> showContractShares(BuildContext context, String documentId) => showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _SharesSheet(documentId: documentId),
    );

class _SharesSheet extends ConsumerStatefulWidget {
  const _SharesSheet({required this.documentId});

  final String documentId;

  @override
  ConsumerState<_SharesSheet> createState() => _SharesSheetState();
}

class _SharesSheetState extends ConsumerState<_SharesSheet> {
  String? _message;

  Future<String?> _create() async {
    final result = await ref.read(contractsRepositoryProvider).share(widget.documentId);
    if (result case Success(value: ContractShare(url: final url?))) await Clipboard.setData(ClipboardData(text: url));
    if (!mounted) return null;
    ref.invalidate(_sharesProvider(widget.documentId));
    setState(() => _message = failureOf(result) ?? 'Lien copié : collez-le dans un message. Il ne sera plus affiché.');
    return null;
  }

  Future<String?> _revoke(String shareId) async {
    final result = await ref.read(contractsRepositoryProvider).revokeShare(widget.documentId, shareId);
    if (!mounted) return null;
    ref.invalidate(_sharesProvider(widget.documentId));
    setState(() => _message = failureOf(result) ?? 'Lien désactivé.');
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final shares = ref.watch(_sharesProvider(widget.documentId));
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Partager le document', style: context.textStyles.titleMedium),
          AppSpacing.gap8,
          Text(
            'Toute personne qui a le lien peut lire le document jusqu’à son expiration. Ne l’envoyez qu’à quelqu’un de confiance.',
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap16,
          ActionButton(label: 'Créer un lien', primary: true, onRun: _create),
          if (_message case final message?) ...[AppSpacing.gap12, InfoNote(message)],
          for (final share in shares.value ?? const <ContractShare>[]) ...[
            AppSpacing.gap16,
            Text(
              'Valable jusqu’au ${formatDateTime(share.expiresAt.toLocal())} · ouvert ${share.openings} fois',
              style: context.textStyles.bodyMedium,
            ),
            AppSpacing.gap8,
            ActionButton(label: 'Désactiver ce lien', onRun: () => _revoke(share.id)),
          ],
        ],
      ),
    );
  }
}
