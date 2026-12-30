import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../domain/conversation.dart';

/// « Fil » (Figma 13b to 13f): the last message above the composer.
class ChatThread extends ConsumerWidget {
  const ChatThread({super.key, required this.entries, required this.showsRelay});

  final List<ChatEntry> entries;

  /// « Continuer sur WhatsApp »
  final bool showsRelay;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lines = _lines(ref.watch(clockProvider)().toLocal());
    return ListView(
      reverse: true,
      padding: EdgeInsets.fromLTRB(
        AppSpacing.s16,
        AppSpacing.s16,
        AppSpacing.s16,
        showsRelay ? 0 : AppSpacing.s12,
      ),
      children: [
        if (showsRelay) ...[
          const Padding(padding: EdgeInsets.only(top: AppSpacing.s4), child: _WhatsAppRelay()),
          AppSpacing.gap12,
        ],
        for (final (index, line) in lines.reversed.indexed) ...[if (index > 0) AppSpacing.gap12, line],
      ],
    );
  }

  /// A heading per day, and the safety notice before the first message.
  List<Widget> _lines(DateTime now) {
    final lines = <Widget>[];
    var hasNotice = false;
    DateTime? day;
    for (final entry in entries) {
      if (!DateUtils.isSameDay(day, entry.sentAt)) {
        day = entry.sentAt;
        lines.add(_Day(formatRecentDay(entry.sentAt, now)));
      }
      if (entry is ChatMessage && !hasNotice) {
        hasNotice = true;
        lines.add(const _SafetyNotice());
      }
      lines.add(switch (entry) { ChatMessage() => _Message(entry), ChatEvent() => _Event(entry) });
    }
    if (!hasNotice) lines.add(const _SafetyNotice());
    return lines;
  }
}

class _Day extends StatelessWidget {
  const _Day(this.label);

  final String label;

  @override
  Widget build(BuildContext context) =>
      Text(label, textAlign: TextAlign.center, style: context.textStyles.labelSmall);
}

class _Event extends StatelessWidget {
  const _Event(this.event);

  final ChatEvent event;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    final (icon, background, foreground) = switch (event.kind) {
      ChatEventKind.success => (AppIcons.check, tokens.brandSoft, context.colors.onPrimaryContainer),
      ChatEventKind.done => (AppIcons.check, tokens.neutralSoft, tokens.neutral),
      ChatEventKind.information => (AppIcons.info, tokens.neutralSoft, tokens.neutral),
      ChatEventKind.warning => (AppIcons.alerte, tokens.warningSoft, tokens.warning),
    };
    return Center(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s6),
        decoration: BoxDecoration(color: background, borderRadius: AppRadii.borderPlein),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            AppIcon(icon, size: AppSizes.iconXs, color: foreground),
            AppSpacing.gap6,
            Flexible(
              child: Text(event.text, style: context.textStyles.labelSmall?.copyWith(color: foreground)),
            ),
          ],
        ),
      ),
    );
  }
}

class _SafetyNotice extends StatelessWidget {
  const _SafetyNotice();

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s10),
        decoration: BoxDecoration(color: context.tokens.neutralSoft, borderRadius: AppRadii.borderM),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AppIcon(AppIcons.shieldCheck, size: AppSizes.chatIcon, color: context.tokens.neutral),
            AppSpacing.gap8,
            Expanded(
              child: Text(
                'Restez sur Wayicar : seuls les paiements et les échanges dans l’application sont protégés.',
                style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral),
              ),
            ),
          ],
        ),
      );
}

class _Message extends StatelessWidget {
  const _Message(this.message);

  final ChatMessage message;

  @override
  Widget build(BuildContext context) {
    final isMine = message.isMine;
    final time = formatClock(message.sentAt);
    return Column(
      crossAxisAlignment: isMine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
      children: [
        Container(
          constraints: BoxConstraints(
            maxWidth: AppSizes.bubbleMaxWidth - (isMine ? AppSizes.borderWidth * 2 : 0),
          ),
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s10),
          decoration: BoxDecoration(
            color: isMine ? context.colors.primary : context.colors.surface,
            borderRadius: isMine ? AppRadii.bulleEnvoyee : AppRadii.bulleRecue,
            border: isMine ? null : Border.all(color: context.tokens.divider),
          ),
          child: Text(
            message.text,
            style: context.textStyles.bodyMedium?.copyWith(color: isMine ? context.colors.onPrimary : null),
          ),
        ),
        AppSpacing.gap4,
        Text(message.isRead ? '$time · Lu' : time, style: context.textStyles.labelSmall),
      ],
    );
  }
}

/// « Relais WhatsApp » (Figma 13b).
class _WhatsAppRelay extends StatelessWidget {
  const _WhatsAppRelay();

  @override
  Widget build(BuildContext context) => Center(
        child: Material(
          color: context.colors.surface,
          shape: StadiumBorder(side: BorderSide(color: context.tokens.divider)),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: () => showComingSoon(context),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: AppSpacing.s16 + AppSizes.borderWidth,
                vertical: AppSpacing.s8 + AppSizes.borderWidth,
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  AppIcon(AppIcons.message, size: AppSizes.chatIcon, color: context.colors.onPrimaryContainer),
                  AppSpacing.gap8,
                  Flexible(
                    child: Text(
                      'Continuer sur WhatsApp',
                      style: context.textStyles.labelMedium?.copyWith(color: context.colors.onPrimaryContainer),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
}
