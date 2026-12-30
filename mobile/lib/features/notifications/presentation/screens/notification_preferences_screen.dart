import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/time_picker.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/notification_models.dart';
import '../notification_controllers.dart';

/// MFC-09B · channels, categories and quiet hours. Security, contracts
/// and payments stay on: they are mandatory.
class NotificationPreferencesScreen extends ConsumerWidget {
  const NotificationPreferencesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final preferences = ref.watch(notificationPreferencesProvider);
    return Scaffold(
      appBar: const AppHeader(title: 'Préférences de notification'),
      body: switch (preferences) {
        AsyncData(:final value) => _Preferences(preferences: value),
        AsyncError(:final error) => ErrorView(
          message: error is AppFailure ? error.message : AppFailure.unknownMessage,
          onRetry: () => ref.invalidate(notificationPreferencesProvider),
        ),
        _ => const LoadingView(),
      },
    );
  }
}

class _Preferences extends ConsumerStatefulWidget {
  const _Preferences({required this.preferences});

  final NotificationPreferences preferences;

  @override
  ConsumerState<_Preferences> createState() => _PreferencesState();
}

class _PreferencesState extends ConsumerState<_Preferences> {
  /// The switch waiting for the API (MFC-09B « En attente »).
  Object? _saving;

  NotificationPreferencesController get _controller => ref.read(notificationPreferencesProvider.notifier);

  Future<void> _save(Object key, Future<AppFailure?> Function() change) async {
    setState(() => _saving = key);
    final failure = await change();
    if (!mounted) return;
    setState(() => _saving = null);
    if (failure != null) showMessage(context, failure.message);
  }

  Future<String?> _pickTime(String current) async {
    final [hours, minutes] = current.split(':').map(int.parse).toList();
    final picked = await pickTimeOfDay(
      context,
      initial: TimeOfDay(hour: hours, minute: minutes),
      help: 'Ne pas déranger',
    );
    if (picked == null) return null;
    String two(int value) => value.toString().padLeft(2, '0');
    return '${two(picked.hour)}:${two(picked.minute)}';
  }

  Future<void> _changeQuietHours({bool start = false}) async {
    final current = widget.preferences.quietHours!;
    final picked = await _pickTime(start ? current.start : current.end);
    if (picked == null || !mounted) return;
    final next = start ? QuietHours(start: picked, end: current.end) : QuietHours(start: current.start, end: picked);
    await _save('quiet', () => _controller.setQuietHours(next));
  }

  Future<void> _reset() async {
    final confirmed = await confirmAction(
      context,
      title: 'Rétablir les préférences ?',
      message: 'Tous les canaux et toutes les catégories seront réactivés, sauf les offres. Les heures de silence seront retirées.',
      confirmLabel: 'Rétablir',
    );
    if (confirmed) await _save('reset', _controller.reset);
  }

  @override
  Widget build(BuildContext context) {
    final preferences = widget.preferences;
    final quiet = preferences.quietHours;
    // Changes are applied by the API at once: none is kept on the phone.
    final locked = _saving != null || ref.watch(isOfflineProvider);
    return ListView(
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s32),
      children: [
        if (ref.watch(isOfflineProvider)) ...[
          Text(
            'Vous êtes hors ligne : reconnectez-vous pour modifier vos préférences.',
            style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.warning),
          ),
          AppSpacing.gap16,
        ],
        SectionCard(
          title: 'Canaux',
          child: _Tiles(
            children: [
              for (final channel in NotificationChannel.values)
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(channel.label),
                  subtitle: Text(channel.hint),
                  value: preferences.channels[channel] ?? true,
                  onChanged: locked ? null : (value) => _save(channel, () => _controller.setChannel(channel, value)),
                ),
            ],
          ),
        ),
        AppSpacing.gap16,
        SectionCard(
          title: 'Ce qui vous est notifié',
          child: _Tiles(
            children: [
              for (final category in preferences.editableCategories)
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(category.label),
                  subtitle: preferences.isMandatory(category) ? const Text('Obligatoire') : null,
                  value: preferences.categories[category] ?? true,
                  onChanged: preferences.isMandatory(category) || locked
                      ? null
                      : (value) => _save(category, () => _controller.setCategory(category, value)),
                ),
            ],
          ),
        ),
        AppSpacing.gap16,
        SectionCard(
          title: 'Heures de silence',
          child: _Tiles(
            children: [
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Ne pas déranger'),
                subtitle: Text(quiet?.label ?? 'Désactivé'),
                value: quiet != null,
                onChanged: locked
                    ? null
                    : (on) => _save(
                        'quiet',
                        () => _controller.setQuietHours(on ? const QuietHours(start: '22:00', end: '07:00') : null),
                      ),
              ),
              if (quiet != null) ...[
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Début'),
                  trailing: Text(quiet.start, style: context.textStyles.bodyLarge),
                  onTap: locked ? null : () => _changeQuietHours(start: true),
                ),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Fin'),
                  trailing: Text(quiet.end, style: context.textStyles.bodyLarge),
                  onTap: locked ? null : _changeQuietHours,
                ),
              ],
              AppSpacing.gap8,
              Text(
                'Les SMS et les push attendent la fin de la plage. Les alertes importantes (sécurité, paiement) arrivent toujours tout de suite.',
                style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
              ),
            ],
          ),
        ),
        AppSpacing.gap24,
        SecondaryButton(
          label: 'Rétablir les préférences par défaut',
          isLoading: _saving == 'reset',
          onPressed: preferences.isDefault || locked ? null : _reset,
        ),
      ],
    );
  }
}

/// Tiles inside a card: their ink needs a Material of their own.
class _Tiles extends StatelessWidget {
  const _Tiles({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Material(
    type: MaterialType.transparency,
    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
  );
}
