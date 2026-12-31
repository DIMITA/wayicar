import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/media/photo_capture.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/chip_row.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../domain/conversation.dart';
import '../chat_controller.dart';
import '../messaging_providers.dart';
import 'chat_icon_button.dart';
import 'voice_bar.dart';

const _maxLength = 2000;

/// « Saisie » (Figma 13b). The send button (once something is typed) and the
/// quick replies are not drawn in Figma.
class ChatComposer extends ConsumerStatefulWidget {
  const ChatComposer(this.conversation, {super.key});

  final Conversation conversation;

  @override
  ConsumerState<ChatComposer> createState() => _ChatComposerState();
}

class _ChatComposerState extends ConsumerState<ChatComposer> {
  final _text = TextEditingController();
  bool _sendingPhoto = false;
  bool _speaking = false;

  ChatController get _controller => ref.read(chatProvider(widget.conversation.bookingId).notifier);

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _send() {
    if (_text.text.trim().isEmpty) return;
    _controller.send(_text.text);
    _text.clear();
  }

  void _insert(String reply) => _text.value = TextEditingValue(
        text: reply,
        selection: TextSelection.collapsed(offset: reply.length),
      );

  void _speak() {
    if (!widget.conversation.canAttach) {
      return showMessage(context, 'Vous pourrez envoyer un message vocal une fois la réservation payée.');
    }
    setState(() => _speaking = true);
  }

  Future<void> _attach() async {
    if (!widget.conversation.canAttach) {
      return showMessage(context, 'Vous pourrez joindre des photos une fois la réservation payée.');
    }
    final source = await showModalBottomSheet<CaptureSource>(
      context: context,
      showDragHandle: true,
      builder: (_) => const _PhotoSourceSheet(),
    );
    if (source == null || !mounted) return;
    setState(() => _sendingPhoto = true);
    final failure = await _controller.sendPhoto(source);
    if (!mounted) return;
    setState(() => _sendingPhoto = false);
    if (failure != null) showMessage(context, failure.message);
  }

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: context.colors.surface,
          border: Border(top: BorderSide(color: context.tokens.divider)),
        ),
        child: SafeArea(
          top: false,
          child: ValueListenableBuilder(
            valueListenable: _text,
            builder: (context, value, _) => Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (_sendingPhoto) const LinearProgressIndicator(semanticsLabel: 'Envoi de la photo'),
                if (_speaking)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(AppSpacing.s8, AppSpacing.s8, AppSpacing.s16, 0),
                    child: VoiceBar(
                      bookingId: widget.conversation.bookingId,
                      onClosed: () => setState(() => _speaking = false),
                    ),
                  )
                else ...[
                  if (value.text.isEmpty) _QuickReplies(onPicked: _insert),
                  _inputRow(context, hasText: value.text.trim().isNotEmpty),
                ],
              ],
            ),
          ),
        ),
      );

  Widget _inputRow(BuildContext context, {required bool hasText}) => Padding(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.s8,
          AppSpacing.s8 + AppSizes.borderWidth,
          AppSpacing.s16,
          0,
        ),
        child: Row(
          children: [
            ChatIconButton(
              icon: AppIcons.plus,
              label: 'Joindre un fichier',
              onPressed: _sendingPhoto ? null : _attach,
            ),
            AppSpacing.gap8,
            Expanded(
              child: Container(
                height: AppSizes.minTouchTarget,
                padding: AppSpacing.screenHorizontal,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: context.tokens.neutralSoft, borderRadius: AppRadii.borderPlein),
                child: TextField(
                  controller: _text,
                  maxLength: _maxLength,
                  textCapitalization: TextCapitalization.sentences,
                  textInputAction: TextInputAction.send,
                  // Keeps the keyboard open between two messages.
                  onEditingComplete: _send,
                  style: context.textStyles.bodyMedium,
                  decoration: InputDecoration.collapsed(
                    hintText: 'Écrire un message…',
                    hintStyle: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
                  ).copyWith(counterText: ''),
                ),
              ),
            ),
            AppSpacing.gap8,
            if (hasText)
              _RoundAction(label: 'Envoyer', icon: AppIcons.chevronRight, onTap: _send)
            else
              _RoundAction(label: 'Message vocal', icon: AppIcons.micro, onTap: _speak),
          ],
        ),
      );
}

class _RoundAction extends StatelessWidget {
  const _RoundAction({required this.label, required this.icon, required this.onTap});

  final String label;
  final String icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Tooltip(
        message: label,
        child: Material(
          color: context.colors.primary,
          shape: const CircleBorder(),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: onTap,
            child: SizedBox.square(
              dimension: AppSizes.minTouchTarget,
              child: Center(child: AppIcon(icon, color: context.colors.onPrimary)),
            ),
          ),
        ),
      );
}

class _QuickReplies extends ConsumerWidget {
  const _QuickReplies({required this.onPicked});

  final ValueChanged<String> onPicked;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final replies = ref.watch(messagingPreferencesProvider).value?.quickReplies ?? const [];
    if (replies.isEmpty) return const SizedBox.shrink();
    return ChipRow(children: [
      for (final reply in replies) SelectableChip(label: reply, selected: false, onTap: () => onPicked(reply)),
    ]);
  }
}

class _PhotoSourceSheet extends StatelessWidget {
  const _PhotoSourceSheet();

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Padding(
          padding: AppSpacing.screenPadding,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Envoyer une photo', style: context.textStyles.titleMedium),
              AppSpacing.gap16,
              PrimaryButton(
                label: 'Prendre une photo',
                onPressed: () => Navigator.of(context).pop(CaptureSource.camera),
              ),
              AppSpacing.gap12,
              SecondaryButton(
                label: 'Choisir dans la galerie',
                onPressed: () => Navigator.of(context).pop(CaptureSource.gallery),
              ),
            ],
          ),
        ),
      );
}
