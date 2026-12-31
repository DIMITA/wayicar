import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/connectivity.dart';
import '../../core/network/result.dart';
import '../../core/theme/app_icons.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../shared/widgets/app_icon.dart';
import '../../shared/widgets/feedback.dart';
import '../../shared/widgets/form_screen.dart';
import 'assistant_repository.dart';

const _maxLength = 1000;
const _suggestions = [
  'Où en est ma réservation ?',
  'Quand ma caution est-elle rendue ?',
  'Que faire en cas de problème avec le véhicule ?',
];

/// « Assistant conversationnel » (MFC-15). Not drawn in Figma: the bubbles of
/// the messages (13b).
class AssistantScreen extends ConsumerStatefulWidget {
  const AssistantScreen({super.key});

  @override
  ConsumerState<AssistantScreen> createState() => _AssistantScreenState();
}

class _AssistantScreenState extends ConsumerState<AssistantScreen> {
  final _text = TextEditingController();
  final _lines = <({String text, bool isMine})>[];
  String? _conversationId;
  bool _waiting = false;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _ask(String text) async {
    final question = text.trim();
    if (question.length < 2 || _waiting) return;
    setState(() {
      _waiting = true;
      _lines.add((text: question, isMine: true));
    });
    _text.clear();
    final result = await ref.read(assistantRepositoryProvider).ask(question, conversationId: _conversationId);
    if (!mounted) return;
    setState(() {
      _waiting = false;
      switch (result) {
        case Success(value: final reply):
          _conversationId = reply.conversationId;
          _lines.add((text: reply.answer, isMine: false));
        case Failure():
          _lines.removeLast();
      }
    });
    if (result case Failure(:final failure)) {
      if (_text.text.isEmpty) _text.text = question;
      showMessage(context, failure.message);
    }
  }

  @override
  Widget build(BuildContext context) {
    final canAsk = !_waiting && !ref.watch(isOfflineProvider);
    return Scaffold(
      appBar: const AppHeader(title: 'Assistant Wayicar'),
      backgroundColor: context.tokens.surfaceMuted,
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: ListView(
                reverse: true,
                padding: AppSpacing.screenPadding,
                children: [
                  if (_waiting) const Center(child: CircularProgressIndicator(semanticsLabel: 'Réponse en cours')),
                  for (final line in _lines.reversed) ...[AppSpacing.gap12, _Line(line.text, isMine: line.isMine)],
                  if (_lines.isEmpty) _Welcome(onPicked: canAsk ? _ask : null),
                ],
              ),
            ),
            Padding(
              padding: AppSpacing.screenPadding,
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _text,
                      maxLength: _maxLength,
                      minLines: 1,
                      maxLines: 4,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(hintText: 'Posez votre question…', counterText: ''),
                    ),
                  ),
                  AppSpacing.gap8,
                  IconButton.filled(
                    tooltip: 'Envoyer',
                    constraints: const BoxConstraints.tightFor(
                      width: AppSizes.minTouchTarget,
                      height: AppSizes.minTouchTarget,
                    ),
                    onPressed: canAsk ? () => _ask(_text.text) : null,
                    icon: AppIcon(AppIcons.chevronRight, color: context.colors.onPrimary),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Welcome extends StatelessWidget {
  const _Welcome({required this.onPicked});

  final ValueChanged<String>? onPicked;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Posez une question sur vos réservations, vos paiements ou vos véhicules. Les réponses sont '
            'automatiques et peuvent contenir des erreurs : pour une décision, contactez l’équipe Wayicar.',
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap12,
          for (final suggestion in _suggestions)
            TextButton(
              onPressed: onPicked == null ? null : () => onPicked!(suggestion),
              child: Text(suggestion, textAlign: TextAlign.start),
            ),
        ],
      );
}

class _Line extends StatelessWidget {
  const _Line(this.text, {required this.isMine});

  final String text;
  final bool isMine;

  @override
  Widget build(BuildContext context) => Align(
        alignment: isMine ? Alignment.centerRight : Alignment.centerLeft,
        child: Container(
          constraints: const BoxConstraints(maxWidth: AppSizes.bubbleMaxWidth),
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s10),
          decoration: BoxDecoration(
            color: isMine ? context.colors.primary : context.colors.surface,
            borderRadius: isMine ? AppRadii.bulleEnvoyee : AppRadii.bulleRecue,
            border: isMine ? null : Border.all(color: context.tokens.divider),
          ),
          child: SelectableText(
            text,
            style: context.textStyles.bodyMedium?.copyWith(color: isMine ? context.colors.onPrimary : null),
          ),
        ),
      );
}
