import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/state/acting_for.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/section_card.dart';
import '../data/api_owner_tools_repository.dart';
import '../domain/owner_tools.dart';
import 'owner_tools_providers.dart';

/// Fleets this user manages for someone else, and invitations (WF-36).
class FleetMembershipsScreen extends ConsumerWidget {
  const FleetMembershipsScreen({super.key});

  Future<String?> _answer(WidgetRef ref, FleetMembership membership, {required bool accept}) async {
    final result = await ref.read(ownerToolsRepositoryProvider).answerMembership(membership.id, accept: accept);
    ref.invalidate(fleetMembershipsProvider);
    return failureOf(result) ?? (accept ? 'Vous pouvez gérer ce parc.' : 'Invitation refusée.');
  }

  Future<void> _leave(BuildContext context, WidgetRef ref, FleetMembership membership) async {
    final confirmed = await confirmAction(
      context,
      title: 'Quitter ce parc ?',
      message: 'Vous n’aurez plus accès aux véhicules de ${membership.ownerName}.',
      confirmLabel: 'Quitter',
      isDestructive: true,
    );
    if (!confirmed) return;
    final result = await ref.read(ownerToolsRepositoryProvider).leaveMembership(membership.id);
    if (ref.read(actingForProvider)?.ownerId == membership.ownerId) ref.read(actingForProvider.notifier).stop();
    ref.invalidate(fleetMembershipsProvider);
    if (context.mounted) showMessage(context, failureOf(result) ?? 'Vous avez quitté ce parc.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final current = ref.watch(actingForProvider)?.ownerId;
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Parcs que je gère'),
      body: AsyncBody(
        value: ref.watch(fleetMembershipsProvider),
        onRefresh: () async => ref.refresh(fleetMembershipsProvider.future).then((_) {}, onError: (_) {}),
        builder: (memberships) => [
          if (memberships.isEmpty) const EmptyText('Aucun propriétaire ne vous a confié son parc.'),
          for (final membership in memberships) ...[
            SectionCard(
              title: 'Parc de ${membership.ownerName}',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(membership.permissions.map((permission) => permission.label).join(', '),
                      style: context.textStyles.bodyMedium),
                  AppSpacing.gap16,
                  if (!membership.active) ...[
                    ActionButton(
                      label: 'Accepter l’invitation',
                      primary: true,
                      onRun: () => _answer(ref, membership, accept: true),
                    ),
                    AppSpacing.gap8,
                    ActionButton(label: 'Refuser', onRun: () => _answer(ref, membership, accept: false)),
                  ] else ...[
                    if (membership.ownerId == current)
                      SecondaryButton(
                        label: 'Revenir à mon compte',
                        onPressed: ref.read(actingForProvider.notifier).stop,
                      )
                    else
                      PrimaryButton(
                        label: 'Gérer ce parc',
                        onPressed: () => ref
                            .read(actingForProvider.notifier)
                            .start(ActingFor(ownerId: membership.ownerId, ownerName: membership.ownerName)),
                      ),
                    AppSpacing.gap8,
                    GhostButton(label: 'Quitter ce parc', onPressed: () => _leave(context, ref, membership)),
                  ],
                ],
              ),
            ),
            AppSpacing.gap12,
          ],
        ],
      ),
    );
  }
}
