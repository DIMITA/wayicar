import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../inspections/presentation/widgets/inspection_widgets.dart' show showReasonSheet;
import '../../domain/conversation.dart';
import '../../../assistant/assistant_repository.dart';
import '../chat_controller.dart';
import '../voice_playback.dart';

const _reasonMinLength = 5;

/// « Bulle » (Figma 13b). A long press copies or reports; a message that did
/// not go through is sent again by a tap (states not drawn in Figma).
class ChatBubble extends ConsumerWidget {
  const ChatBubble({super.key, required this.bookingId, required this.message});

  final String bookingId;
  final ChatMessage message;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isMine = message.isMine;
    final failed = message.delivery == ChatDelivery.failed;
    return Column(
      crossAxisAlignment: isMine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
      children: [
        GestureDetector(
          onTap: failed ? () => _retryOrDiscard(context, ref) : null,
          onLongPress: message.isHidden ? null : () => _options(context, ref),
          child: Container(
            constraints: BoxConstraints(
              maxWidth: AppSizes.bubbleMaxWidth - (isMine ? AppSizes.borderWidth * 2 : 0),
            ),
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s10),
            decoration: BoxDecoration(
              color: isMine ? context.colors.primary : context.colors.surface,
              borderRadius: isMine ? AppRadii.bulleEnvoyee : AppRadii.bulleRecue,
              border: isMine ? null : Border.all(color: context.tokens.divider),
            ),
            child: _content(context),
          ),
        ),
        AppSpacing.gap4,
        Text(
          _status,
          style: context.textStyles.labelSmall?.copyWith(color: failed ? context.colors.error : null),
        ),
      ],
    );
  }

  Widget _content(BuildContext context) {
    final color = message.isMine ? context.colors.onPrimary : null;
    if (message.attachmentMime case final mime?) {
      if (message.isVoice) return _Voice(bookingId: bookingId, message: message);
      return mime.startsWith('image/')
          ? _Photo(bookingId: bookingId, messageId: message.id)
          : Text('Document PDF', style: context.textStyles.bodyMedium?.copyWith(color: color));
    }
    final written = Text(
      message.text,
      style: context.textStyles.bodyMedium?.copyWith(
        color: color,
        fontStyle: message.isHidden ? FontStyle.italic : null,
      ),
    );
    final translation = message.translation;
    if (translation == null || translation == message.text) return written;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        written,
        AppSpacing.gap8,
        Text('Traduction automatique', style: context.textStyles.labelSmall?.copyWith(color: color)),
        Text(translation, style: context.textStyles.bodyMedium?.copyWith(color: color)),
      ],
    );
  }

  String get _status {
    final time = formatClock(message.sentAt);
    return switch (message.delivery) {
      ChatDelivery.sending => 'En attente d’envoi',
      ChatDelivery.failed => 'Non envoyé · Touchez pour réessayer',
      ChatDelivery.sent when message.isReported => '$time · Signalé',
      ChatDelivery.sent when message.isMasked && message.isMine => '$time · Coordonnées masquées avant le paiement',
      ChatDelivery.sent => message.isRead ? '$time · Lu' : time,
    };
  }

  Future<void> _retryOrDiscard(BuildContext context, WidgetRef ref) async {
    final retry = await showModalBottomSheet<bool>(
      context: context,
      showDragHandle: true,
      builder: (context) => _Choices(actions: {
        'Réessayer': () => Navigator.of(context).pop(true),
        'Supprimer ce message': () => Navigator.of(context).pop(false),
      }),
    );
    if (retry == null || !context.mounted) return;
    final controller = ref.read(chatProvider(bookingId).notifier);
    retry ? controller.retry(message.id) : controller.discard(message.id);
  }

  Future<void> _options(BuildContext context, WidgetRef ref) => showModalBottomSheet<void>(
        context: context,
        showDragHandle: true,
        builder: (sheet) => _Choices(actions: {
          if (message.text.isNotEmpty)
            'Copier le texte': () {
              Clipboard.setData(ClipboardData(text: message.text));
              Navigator.of(sheet).pop();
              showMessage(context, 'Message copié.');
            },
          if (message.canTranslate && ref.read(hasAssistantProvider))
            'Traduire': () {
              Navigator.of(sheet).pop();
              _translate(context, ref);
            },
          if (message.canReport)
            'Signaler ce message': () {
              Navigator.of(sheet).pop();
              _report(context, ref);
            },
        }),
      );

  Future<void> _translate(BuildContext context, WidgetRef ref) async {
    final failure = await ref.read(chatProvider(bookingId).notifier).translate(message.id);
    if (failure != null && context.mounted) showMessage(context, failure.message);
  }

  Future<void> _report(BuildContext context, WidgetRef ref) async {
    final reason = await showReasonSheet(
      context,
      title: 'Signaler ce message',
      message: 'L’équipe Wayicar pourra lire cette conversation pour traiter votre signalement.',
      confirmLabel: 'Signaler',
      hint: 'Ce qui pose problème…',
      minLength: _reasonMinLength,
    );
    if (reason == null || !context.mounted) return;
    final failure = await ref.read(chatProvider(bookingId).notifier).report(message.id, reason);
    if (context.mounted) showMessage(context, failure?.message ?? 'Signalement envoyé.');
  }
}

class _Choices extends StatelessWidget {
  const _Choices({required this.actions});

  final Map<String, VoidCallback> actions;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Padding(
          padding: AppSpacing.screenPadding,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (index, MapEntry(key: label, value: run)) in actions.entries.indexed) ...[
                if (index > 0) AppSpacing.gap12,
                SecondaryButton(label: label, onPressed: run),
              ],
            ],
          ),
        ),
      );
}

/// Not drawn in Figma.
class _Voice extends ConsumerWidget {
  const _Voice({required this.bookingId, required this.message});

  final String bookingId;
  final ChatMessage message;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final color = message.isMine ? context.colors.onPrimary : context.colors.onSurface;
    final isPlaying = ref.watch(voicePlaybackProvider) == message.id;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          tooltip: isPlaying ? 'Arrêter' : 'Écouter le message vocal',
          color: color,
          onPressed: () async {
            final played = await ref.read(voicePlaybackProvider.notifier).toggle(bookingId, message.id);
            if (!played && context.mounted) showMessage(context, 'Ce message vocal ne peut pas être écouté.');
          },
          icon: Icon(isPlaying ? Icons.stop_rounded : Icons.play_arrow_rounded),
        ),
        AppSpacing.gap8,
        Text(
          switch (message.duration) { final length? => formatDuration(length), _ => 'Message vocal' },
          style: context.textStyles.bodyMedium?.copyWith(color: color),
        ),
      ],
    );
  }
}

class _Photo extends ConsumerWidget {
  const _Photo({required this.bookingId, required this.messageId});

  final String bookingId;
  final String messageId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final key = (bookingId, messageId);
    return SizedBox.square(
      dimension: AppSizes.chatPhoto,
      child: switch (ref.watch(chatAttachmentProvider(key))) {
        AsyncValue(:final value?) => GestureDetector(
            onTap: () => _open(context, value),
            child: Image.memory(value, fit: BoxFit.cover, semanticLabel: 'Photo jointe', gaplessPlayback: true),
          ),
        AsyncValue(:final error?) => TextButton(
            onPressed: () => ref.invalidate(chatAttachmentProvider(key)),
            child: Text(error is AppFailure && error.isNetwork ? 'Photo non chargée · Réessayer' : 'Photo indisponible'),
          ),
        _ => const Center(child: CircularProgressIndicator()),
      },
    );
  }

  void _open(BuildContext context, Uint8List bytes) => showDialog<void>(
        context: context,
        builder: (context) => Dialog.fullscreen(
          child: SafeArea(
            child: Column(
              children: [
                Expanded(child: InteractiveViewer(child: Center(child: Image.memory(bytes)))),
                Padding(
                  padding: AppSpacing.screenPadding,
                  child: SecondaryButton(label: 'Fermer', onPressed: () => Navigator.of(context).pop()),
                ),
              ],
            ),
          ),
        ),
      );
}
