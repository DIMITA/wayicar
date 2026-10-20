import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../kyc/domain/kyc_document.dart' show parseApiDate;
import '../../domain/vehicle.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_records.dart';
import '../vehicle_documents_controller.dart';

/// MFC-03B: required documents first (carte grise, assurance, mandate when
/// the carte grise is in another name), then the optional ones.
class VehicleDocumentsPanel extends ConsumerWidget {
  const VehicleDocumentsPanel({super.key, required this.vehicle});

  final Vehicle vehicle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(vehicleDocumentsProvider(vehicle.id));
    final required = vehicle.requiredDocuments;
    final requiredTypes = {for (final document in required) document.type};
    final optional = VehicleDocumentType.values.where((type) => !requiredTypes.contains(type));
    final editable = vehicle.status.canManageDocuments;

    Future<void> withdraw(VehicleDocument document) async {
      final confirmed = await confirmAction(
        context,
        title: 'Retirer cette version ?',
        message: 'Le document en analyse sera retiré. Vous pourrez en déposer un autre.',
        confirmLabel: 'Retirer',
        isDestructive: true,
      );
      if (!confirmed) return;
      final failure = await ref.read(vehicleDocumentsProvider(vehicle.id).notifier).withdraw(document.id);
      if (context.mounted) showMessage(context, failure?.message ?? 'Version retirée.');
    }

    Widget card(VehicleDocumentType type, DocumentValidity? validity) => _DocumentCard(
          type: type,
          validity: validity,
          current: state.current(type),
          hasDraft: !state.draftOf(type).isEmpty,
          editable: editable,
          onOpen: () => context.push(AppRoutes.vehicleDocument(vehicle.id, type.apiName)),
          onWithdraw: withdraw,
        );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const InfoNote('Vos documents sont chiffrés et ne sont jamais montrés aux locataires. '
            'Si la carte grise n’est pas à votre nom, un mandat du propriétaire vous sera demandé.'),
        AppSpacing.gap16,
        const SectionLabel('Obligatoires'),
        for (final document in required) ...[card(document.type, document.validity), AppSpacing.gap12],
        AppSpacing.gap8,
        const SectionLabel('Facultatifs'),
        for (final type in optional) ...[card(type, state.current(type)?.validity), AppSpacing.gap12],
      ],
    );
  }
}

class _DocumentCard extends StatelessWidget {
  const _DocumentCard({
    required this.type,
    required this.validity,
    required this.current,
    required this.hasDraft,
    required this.editable,
    required this.onOpen,
    required this.onWithdraw,
  });

  final VehicleDocumentType type;

  /// Null for an optional document never sent.
  final DocumentValidity? validity;
  final VehicleDocument? current;
  final bool hasDraft;
  final bool editable;
  final VoidCallback onOpen;
  final ValueChanged<VehicleDocument> onWithdraw;

  String get _actionLabel {
    if (hasDraft) return 'Reprendre le dépôt';
    return switch (validity) {
      null || DocumentValidity.absent => 'Ajouter',
      DocumentValidity.toRenew || DocumentValidity.expired => 'Renouveler',
      _ => 'Remplacer',
    };
  }

  @override
  Widget build(BuildContext context) {
    final document = current;
    final expiry = parseApiDate(document?.expiryDate);
    final lines = <String>[
      if (expiry != null) 'Expire le ${formatShortDate(expiry)}',
      if (document?.rejectionReason case final reason?) 'Motif : ${documentRejectionLabel(reason)}',
      if (document?.reviewMessage case final message? when message.isNotEmpty) message,
      if (document?.replacementRequestedAt != null) 'Le support Wayicar vous demande un nouveau document.',
      if (hasDraft) 'Dépôt en préparation sur ce téléphone.',
    ];
    final canWithdraw = editable && document != null && document.status.canWithdraw;
    return SectionCard(
      title: type.label,
      trailing: validity == null ? null : StatusBadge(label: validity!.label, tone: validity!.tone),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final line in lines)
            Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.s4),
              child: Text(line, style: context.textStyles.bodySmall),
            ),
          if (editable)
            Row(
              children: [
                TextButton(onPressed: onOpen, child: Text(_actionLabel)),
                if (canWithdraw) TextButton(onPressed: () => onWithdraw(document), child: const Text('Retirer')),
              ],
            ),
        ],
      ),
    );
  }
}
