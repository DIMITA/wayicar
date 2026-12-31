import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/network/result.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/state/offline_guard.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../assistant/assistant_repository.dart';
import '../../data/messaging_data_providers.dart';
import '../../domain/conversation.dart';
import '../chat_controller.dart';
import '../messaging_providers.dart';

enum _Option { summary, pin, archive, block, quickReplies }

/// Not drawn in Figma: opened from the name of the person, or by a long press
/// in the list.
Future<void> showConversationOptions(BuildContext context, WidgetRef ref, Conversation conversation) async {
  final option = await showModalBottomSheet<_Option>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (_) => _OptionsSheet(conversation, canSummarize: ref.read(hasAssistantProvider)),
  );
  if (option == null || !context.mounted) return;
  if (option == _Option.quickReplies) {
    await context.push(AppRoutes.quickReplies);
    return;
  }
  if (option == _Option.summary) return _summarize(context, ref, conversation);
  if (option == _Option.block && !conversation.isBlocked && !await _confirmBlock(context, conversation)) return;
  if (!context.mounted) return;
  final failure = await _apply(ref, conversation, option);
  if (failure != null && context.mounted) showMessage(context, failure.message);
}

/// Read from the API, not kept: the conversation goes on.
Future<void> _summarize(BuildContext context, WidgetRef ref, Conversation conversation) => showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Résumé automatique'),
        content: SingleChildScrollView(child: _Summary(conversation.bookingId)),
        actions: [TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Fermer'))],
      ),
    );

class _Summary extends ConsumerStatefulWidget {
  const _Summary(this.bookingId);

  final String bookingId;

  @override
  ConsumerState<_Summary> createState() => _SummaryState();
}

class _SummaryState extends ConsumerState<_Summary> {
  late final _summary = ref.read(messagingRepositoryProvider).summarize(widget.bookingId);

  @override
  Widget build(BuildContext context) => FutureBuilder(
        future: _summary,
        builder: (context, snapshot) => switch (snapshot.data) {
          Success(:final value) => Text(value),
          Failure(:final failure) => FailureMessage(failure.message),
          null => const Center(child: CircularProgressIndicator()),
        },
      );
}

Future<bool> _confirmBlock(BuildContext context, Conversation conversation) => confirmAction(
      context,
      title: 'Bloquer ${conversation.name} ?',
      message: 'Vous ne pourrez plus vous écrire, sauf pendant une location en cours entre vous.',
      confirmLabel: 'Bloquer',
      isDestructive: true,
    );

Future<AppFailure?> _apply(WidgetRef ref, Conversation conversation, _Option option) async {
  if (ref.read(isOfflineProvider)) return offlineActionFailure;
  final repository = ref.read(messagingRepositoryProvider);
  final id = conversation.bookingId;
  final result = await switch (option) {
    _Option.pin => repository.arrange(id, pinned: !conversation.isPinned),
    _Option.archive => repository.arrange(id, archived: !conversation.isArchived),
    _ => repository.setBlocked(id, blocked: !conversation.isBlocked),
  };
  if (result case Failure(:final failure)) return failure;
  if (!ref.context.mounted) return null;
  ref.invalidate(conversationsProvider);
  ref.invalidate(chatProvider(id));
  return null;
}

class _OptionsSheet extends StatelessWidget {
  const _OptionsSheet(this.conversation, {required this.canSummarize});

  final bool canSummarize;

  final Conversation conversation;

  @override
  Widget build(BuildContext context) {
    Widget button(String label, _Option option) => Padding(
          padding: const EdgeInsets.only(top: AppSpacing.s12),
          child: SecondaryButton(label: label, onPressed: () => Navigator.of(context).pop(option)),
        );
    return SafeArea(
      child: Padding(
        padding: AppSpacing.screenPadding,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(conversation.name, style: context.textStyles.titleMedium),
            if (canSummarize) button('Résumer la conversation', _Option.summary),
            button(conversation.isPinned ? 'Ne plus épingler' : 'Épingler en haut de la liste', _Option.pin),
            button(conversation.isArchived ? 'Sortir des archives' : 'Archiver', _Option.archive),
            button('Réponses rapides', _Option.quickReplies),
            if (conversation.isBlocked)
              button('Débloquer cette personne', _Option.block)
            else if (conversation.canBlock)
              button('Bloquer cette personne', _Option.block),
          ],
        ),
      ),
    );
  }
}
