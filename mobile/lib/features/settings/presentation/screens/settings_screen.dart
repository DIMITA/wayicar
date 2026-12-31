import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/user_settings.dart';
import '../account_security_controller.dart';
import '../settings_controller.dart';

/// MFC-01E: preferences, saved on each change.
class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final settings = ref.watch(settingsControllerProvider);
    return Scaffold(
      appBar: const AppHeader(title: 'Paramètres'),
      body: switch (settings) {
        AsyncValue(:final value?) => _SettingsList(settings: value),
        AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(settingsControllerProvider),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _SettingsList extends ConsumerWidget {
  const _SettingsList({required this.settings});

  final UserSettings settings;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(accountSecurityControllerProvider);

    Future<void> change(UserSettings next) async {
      final failure = await ref.read(settingsControllerProvider.notifier).change(next);
      if (failure != null && context.mounted) showMessage(context, failure.message);
    }

    final privacy = settings.privacy;
    return ListView(
      padding: const EdgeInsets.only(bottom: AppSpacing.s32),
      children: [
        const _SectionTitle('Général'),
        ListTile(
          leading: const AppIcon(AppIcons.langue),
          title: const Text('Langue'),
          trailing: Text(settings.language.label, style: context.textStyles.bodyMedium),
          onTap: () async {
            final language = await _pickLanguage(context, settings.language);
            if (language != null && language != settings.language) {
              await change(settings.copyWith(language: language));
            }
          },
        ),
        const _SectionTitle('Notifications'),
        // Channels, categories and quiet hours live in one place (MFC-09B).
        ListTile(
          leading: const AppIcon(AppIcons.bell),
          title: const Text('Préférences de notification'),
          subtitle: const Text('Canaux, catégories et heures de silence. Les alertes de sécurité restent activées.'),
          onTap: () => context.push(AppRoutes.notificationPreferences),
        ),
        const _SectionTitle('Confidentialité'),
        _toggle('Afficher ma photo aux autres membres', privacy.showPhoto,
            (v) => change(settings.copyWith(privacy: privacy.copyWith(showPhoto: v)))),
        _toggle('Afficher ma ville', privacy.showCity,
            (v) => change(settings.copyWith(privacy: privacy.copyWith(showCity: v)))),
        _toggle('Afficher quand je suis en ligne', privacy.showPresence,
            (v) => change(settings.copyWith(privacy: privacy.copyWith(showPresence: v)))),
        _toggle('Localisation GPS', settings.gpsAllowed, (v) => change(settings.copyWith(gpsAllowed: v)),
            subtitle: 'Pour vous proposer les véhicules proches de vous.'),
        _toggle('Cookies de mesure d’audience', settings.cookiesAccepted,
            (v) => change(settings.copyWith(cookiesAccepted: v))),
        const _SectionTitle('Sécurité du compte'),
        ListTile(
          leading: const Icon(Icons.lock_outline),
          title: const Text('Modifier le mot de passe'),
          onTap: () => context.push(AppRoutes.changePassword),
        ),
        ListTile(
          leading: const Icon(Icons.history),
          title: const Text('Historique de sécurité'),
          onTap: () => context.push(AppRoutes.securityHistory),
        ),
        ListTile(
          leading: const Icon(Icons.devices_outlined),
          title: const Text('Se déconnecter de tous les appareils'),
          onTap: () => _logoutAll(context, ref),
        ),
        const _SectionTitle('Compte'),
        ListTile(
          leading: const Icon(Icons.restart_alt),
          title: const Text('Rétablir les paramètres par défaut'),
          onTap: () => _reset(context, ref),
        ),
        ListTile(
          leading: const Icon(Icons.download_outlined),
          title: const Text('Télécharger mes données'),
          onTap: () => context.push(AppRoutes.dataExport),
        ),
        ListTile(
          leading: Icon(Icons.person_off_outlined, color: context.tokens.danger),
          title: Text('Désactiver mon compte', style: TextStyle(color: context.tokens.danger)),
          onTap: () => context.push(AppRoutes.deactivate),
        ),
        ListTile(
          leading: Icon(Icons.delete_forever_outlined, color: context.tokens.danger),
          title: Text('Supprimer mon compte', style: TextStyle(color: context.tokens.danger)),
          onTap: () => context.push(AppRoutes.deleteAccount),
        ),
      ],
    );
  }

  Widget _toggle(String label, bool value, ValueChanged<bool> onChanged, {String? subtitle}) =>
      SwitchListTile(
        title: Text(label),
        subtitle: subtitle == null ? null : Text(subtitle),
        value: value,
        onChanged: onChanged,
      );

  Future<AppLanguage?> _pickLanguage(BuildContext context, AppLanguage current) =>
      showModalBottomSheet<AppLanguage>(
        context: context,
        showDragHandle: true,
        builder: (context) => SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final language in AppLanguage.values)
                ListTile(
                  title: Text(language.label),
                  trailing: language == current ? const Icon(Icons.check) : null,
                  onTap: () => Navigator.of(context).pop(language),
                ),
            ],
          ),
        ),
      );

  Future<void> _logoutAll(BuildContext context, WidgetRef ref) async {
    final confirmed = await confirmAction(
      context,
      title: 'Se déconnecter de tous les appareils ?',
      message: 'Toutes vos sessions seront fermées, y compris celle-ci.',
      confirmLabel: 'Tout déconnecter',
    );
    if (!confirmed) return;
    final done = await ref.read(accountSecurityControllerProvider.notifier).logoutAll();
    if (done || !context.mounted) return;
    final failure = ref.read(accountSecurityControllerProvider).failure;
    showMessage(context, failure?.message ?? AppFailure.unknownMessage);
  }

  Future<void> _reset(BuildContext context, WidgetRef ref) async {
    final confirmed = await confirmAction(
      context,
      title: 'Rétablir les paramètres ?',
      message: 'Vos préférences de notification, de confidentialité et de langue reviendront aux valeurs par défaut.',
      confirmLabel: 'Rétablir',
    );
    if (!confirmed) return;
    final failure = await ref.read(settingsControllerProvider.notifier).reset();
    if (context.mounted) showMessage(context, failure?.message ?? 'Paramètres rétablis.');
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.label);

  final String label;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.screenMargin,
          AppSpacing.s24,
          AppSpacing.screenMargin,
          AppSpacing.s8,
        ),
        child: Text(label.toUpperCase(), style: context.tokens.overline),
      );
}
