import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/models/status_tone.dart';
import '../../../core/utils/date_formats.dart';
import '../../../core/utils/identifier.dart';
import '../../../core/utils/phone_number_validator.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/phone_field.dart';
import '../../../shared/widgets/section_card.dart';
import '../../../shared/widgets/selectable_chip.dart';
import '../../../shared/widgets/status_badge.dart';
import '../data/api_owner_tools_repository.dart';
import '../domain/owner_tools.dart';
import 'owner_tools_providers.dart';

/// The people who manage the fleet, and what they did (WF-36).
class FleetManagersScreen extends ConsumerWidget {
  const FleetManagersScreen({super.key});

  /// [manager] null: an invitation.
  Future<void> _edit(BuildContext context, WidgetRef ref, [FleetManager? manager]) async {
    final repository = ref.read(ownerToolsRepositoryProvider);
    final phone = TextEditingController();
    var country = defaultCountry;
    final permissions = {...?manager?.permissions};
    final done = await showFormSheet(
      context,
      title: manager == null ? 'Inviter un gestionnaire' : 'Modifier les droits',
      confirmLabel: manager == null ? 'Envoyer l’invitation' : 'Enregistrer',
      fields: (setState) => [
        if (manager == null)
          PhoneField(controller: phone, country: country, onCountryChanged: (value) => setState(() => country = value)),
        Text('Vos revenus, votre identité et vos contrats restent à vous seul.', style: context.textStyles.bodySmall),
        PermissionChips(
          selected: permissions,
          onTap: (permission) => setState(() {
            if (!permissions.remove(permission)) permissions.add(permission);
          }),
        ),
      ],
      onSubmit: () async {
        if (permissions.isEmpty) return 'Choisissez au moins un droit.';
        if (manager != null) return failureOf(await repository.changeManager(manager.id, permissions));
        final number = const PhoneNumberValidator().normalize(phone.text, country: country);
        if (number == null) return PhoneNumberValidator.invalidMessage;
        return failureOf(await repository.inviteManager(number, permissions));
      },
    );
    if (!done) return;
    ref.invalidate(fleetManagersProvider);
    if (context.mounted) showMessage(context, manager == null ? 'Invitation envoyée.' : 'Droits modifiés.');
  }

  Future<void> _remove(BuildContext context, WidgetRef ref, FleetManager manager) async {
    final confirmed = await confirmAction(
      context,
      title: 'Retirer cet accès ?',
      message: '${manager.name ?? manager.phoneMasked} ne pourra plus gérer votre parc.',
      confirmLabel: 'Retirer',
      isDestructive: true,
    );
    if (!confirmed) return;
    final result = await ref.read(ownerToolsRepositoryProvider).removeManager(manager.id);
    if (!context.mounted) return;
    showMessage(context, failureOf(result) ?? 'Accès retiré.');
    ref.invalidate(fleetManagersProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        backgroundColor: context.tokens.surfaceMuted,
        appBar: const AppHeader(title: 'Gestionnaires du parc'),
        body: AsyncBody(
          value: ref.watch(fleetManagersProvider),
          onRefresh: () async => ref.refresh(fleetManagersProvider.future).then((_) {}, onError: (_) {}),
          builder: (data) {
            final (managers, actions) = data;
            return [
              PrimaryButton(label: 'Inviter un gestionnaire', onPressed: () => _edit(context, ref)),
              AppSpacing.gap16,
              if (managers.isEmpty) const EmptyText('Vous gérez votre parc seul pour le moment.'),
              for (final manager in managers) ...[
                SectionCard(
                  title: manager.name ?? manager.phoneMasked,
                  trailing: StatusBadge(
                    label: manager.active ? 'Actif' : 'Invité',
                    tone: manager.active ? StatusTone.success : StatusTone.info,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(manager.permissions.map((permission) => permission.label).join(', '),
                          style: context.textStyles.bodyMedium),
                      AppSpacing.gap12,
                      SecondaryButton(label: 'Modifier les droits', onPressed: () => _edit(context, ref, manager)),
                      AppSpacing.gap8,
                      GhostButton(label: 'Retirer l’accès', onPressed: () => _remove(context, ref, manager)),
                    ],
                  ),
                ),
                AppSpacing.gap12,
              ],
              if (actions.isNotEmpty) ...[
                AppSpacing.gap12,
                SectionCard(
                  title: 'Dernières actions',
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      for (final action in actions)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
                          child: Text(
                            '${action.actorName ?? 'Gestionnaire'} · ${action.label}\n${formatDateTime(action.occurredAt.toLocal())}',
                            style: context.textStyles.bodyMedium,
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ];
          },
        ),
      );
}

class PermissionChips extends StatelessWidget {
  const PermissionChips({super.key, required this.selected, required this.onTap});

  final Set<FleetPermission> selected;
  final ValueChanged<FleetPermission> onTap;

  @override
  Widget build(BuildContext context) => Wrap(
        spacing: AppSpacing.s8,
        runSpacing: AppSpacing.s8,
        children: [
          for (final permission in FleetPermission.values)
            SelectableChip(
              label: permission.label,
              selected: selected.contains(permission),
              onTap: () => onTap(permission),
            ),
        ],
      );
}
