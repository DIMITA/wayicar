import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/connectivity.dart';
import '../../../core/network/result.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/async_states.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../assistant/assistant_repository.dart';
import '../data/messaging_data_providers.dart';
import '../domain/messaging_repository.dart';
import 'messaging_providers.dart';

const _maxReplies = 10;

/// « Réponses rapides » and « Réponse automatique » (MFC-12K §3 and §8). Not
/// drawn in Figma.
class QuickRepliesScreen extends ConsumerWidget {
  const QuickRepliesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        appBar: const AppHeader(title: 'Réponses rapides'),
        body: switch (ref.watch(messagingPreferencesProvider)) {
          AsyncValue(:final value?) => _Form(value),
          AsyncValue(:final error?) => ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(messagingPreferencesProvider),
            ),
          _ => const LoadingView(),
        },
      );
}

class _Form extends ConsumerStatefulWidget {
  const _Form(this.preferences);

  final MessagingPreferences preferences;

  @override
  ConsumerState<_Form> createState() => _FormState();
}

class _FormState extends ConsumerState<_Form> {
  late final _replies = TextEditingController(text: widget.preferences.quickReplies.join('\n'));
  late final _automatic = TextEditingController(text: widget.preferences.autoReply);
  late bool _autoTranslate = widget.preferences.autoTranslate;
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _replies.dispose();
    _automatic.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final replies = _replies.text.split('\n').map((line) => line.trim()).where((line) => line.isNotEmpty).toList();
    if (replies.length > _maxReplies) {
      return setState(() => _error = 'Gardez $_maxReplies réponses rapides au maximum.');
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    final result = await ref
        .read(messagingRepositoryProvider)
        .savePreferences(MessagingPreferences(
          quickReplies: replies,
          autoReply: _automatic.text.trim(),
          autoTranslate: _autoTranslate,
        ));
    if (!mounted) return;
    setState(() => _saving = false);
    switch (result) {
      case Success():
        ref.invalidate(messagingPreferencesProvider);
        showMessage(context, 'Réponses enregistrées.');
      case Failure(:final failure):
        setState(() => _error = failure.message);
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
        padding: AppSpacing.screenPadding,
        children: [
          Text(
            'Une réponse par ligne. Elles s’affichent au-dessus de la zone de saisie.',
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap16,
          AppTextField(
            label: 'Réponses rapides',
            controller: _replies,
            hint: 'Bien reçu, à demain !',
            minLines: 4,
            maxLines: _maxReplies,
            keyboardType: TextInputType.multiline,
          ),
          AppSpacing.gap16,
          AppTextField(
            label: 'Réponse automatique',
            controller: _automatic,
            hint: 'Envoyée au premier message d’un locataire',
            minLines: 2,
            maxLines: 5,
            keyboardType: TextInputType.multiline,
          ),
          if (ref.watch(hasAssistantProvider))
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Traduire les messages reçus'),
              subtitle: const Text('Dans la langue de vos paramètres, sous le message d’origine.'),
              value: _autoTranslate,
              onChanged: (value) => setState(() => _autoTranslate = value),
            ),
          if (_error case final error?) ...[AppSpacing.gap16, FailureMessage(error)],
          AppSpacing.gap24,
          PrimaryButton(
            label: 'Enregistrer',
            isLoading: _saving,
            onPressed: ref.watch(isOfflineProvider) ? null : _save,
          ),
        ],
      );
}
