import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_icons.dart';
import '../../../core/theme/app_radii.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/clock.dart';
import '../../../core/utils/date_formats.dart';
import '../../../shared/widgets/app_icon.dart';
import '../../../shared/widgets/async_states.dart';
import '../../../shared/widgets/chip_row.dart';
import '../../../shared/widgets/selectable_chip.dart';
import '../domain/conversation.dart';
import 'messaging_providers.dart';
import 'widgets/conversation_avatar.dart';

/// Figma 13a · Messages.
class MessagesScreen extends ConsumerStatefulWidget {
  const MessagesScreen({super.key});

  @override
  ConsumerState<MessagesScreen> createState() => _MessagesScreenState();
}

class _MessagesScreenState extends ConsumerState<MessagesScreen> {
  String _query = '';
  bool _unreadOnly = false;

  @override
  Widget build(BuildContext context) {
    final conversations = ref.watch(conversationsProvider);
    final unread = conversations.value?.where((conversation) => conversation.isUnread).length ?? 0;
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      body: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.s16, AppSpacing.s8, AppSpacing.s16, AppSpacing.s16),
              child: Semantics(header: true, child: Text('Messages', style: context.textStyles.headlineMedium)),
            ),
            Padding(
              padding: AppSpacing.screenHorizontal,
              child: _SearchField(onChanged: (query) => setState(() => _query = query)),
            ),
            AppSpacing.gap8,
            ChipRow(children: [
              SelectableChip(
                label: 'Toutes',
                selected: !_unreadOnly,
                onTap: () => setState(() => _unreadOnly = false),
              ),
              SelectableChip(
                label: unread > 0 ? 'Non lues ($unread)' : 'Non lues',
                selected: _unreadOnly,
                onTap: () => setState(() => _unreadOnly = true),
              ),
            ]),
            Expanded(
              child: switch (conversations) {
                AsyncValue(:final value?) => RefreshIndicator(
                    onRefresh: () => ref.refresh(conversationsProvider.future),
                    child: _ConversationList([
                      for (final conversation in value)
                        if (conversation.matches(_query) && (!_unreadOnly || conversation.isUnread)) conversation,
                    ], isFiltered: value.isNotEmpty),
                  ),
                AsyncValue(:final error?) => ErrorView(
                    message: error is AppFailure ? error.message : AppFailure.unknownMessage,
                    onRetry: () => ref.invalidate(conversationsProvider),
                  ),
                _ => const LoadingView(),
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _SearchField extends StatelessWidget {
  const _SearchField({required this.onChanged});

  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => Container(
        height: AppSizes.minTouchTarget,
        padding: AppSpacing.screenHorizontal,
        decoration: BoxDecoration(color: context.tokens.neutralSoft, borderRadius: AppRadii.borderPlein),
        child: Row(
          children: [
            AppIcon(AppIcons.search, size: AppSizes.iconLine, color: context.tokens.textMuted),
            const SizedBox(width: AppSpacing.s10),
            Expanded(
              child: TextField(
                onChanged: onChanged,
                textInputAction: TextInputAction.search,
                style: context.textStyles.bodyMedium,
                decoration: InputDecoration.collapsed(
                  hintText: 'Rechercher une conversation',
                  hintStyle: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
                ),
              ),
            ),
          ],
        ),
      );
}

class _ConversationList extends StatelessWidget {
  const _ConversationList(this.conversations, {required this.isFiltered});

  final List<Conversation> conversations;

  /// Some conversations exist, the search or the filter hides them.
  final bool isFiltered;

  @override
  Widget build(BuildContext context) => ListView(
        padding: AppSpacing.screenPadding,
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (conversations.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s32),
              child: Text(
                isFiltered
                    ? 'Aucune conversation ne correspond.'
                    : 'Vos conversations avec les propriétaires apparaîtront ici.',
                textAlign: TextAlign.center,
                style: context.textStyles.bodyLarge,
              ),
            )
          else
            Material(
              color: context.colors.surface,
              clipBehavior: Clip.antiAlias,
              shape: RoundedRectangleBorder(
                borderRadius: AppRadii.borderL,
                side: BorderSide(color: context.tokens.divider),
              ),
              child: Padding(
                padding: const EdgeInsets.all(AppSizes.borderWidth),
                child: Column(
                  children: [
                    for (final (index, conversation) in conversations.indexed) ...[
                      if (index > 0) const Divider(),
                      _ConversationTile(conversation),
                    ],
                  ],
                ),
              ),
            ),
        ],
      );
}

class _ConversationTile extends ConsumerWidget {
  const _ConversationTile(this.conversation);

  final Conversation conversation;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lastAt = conversation.lastMessageAt;
    return InkWell(
      onTap: () => context.push(AppRoutes.conversation(conversation.bookingId)),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s14),
        child: Row(
          children: [
            ConversationAvatar(conversation),
            AppSpacing.gap12,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          conversation.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: context.textStyles.titleSmall,
                        ),
                      ),
                      if (lastAt != null) ...[
                        AppSpacing.gap8,
                        Text(
                          formatRecent(lastAt, ref.watch(clockProvider)().toLocal()),
                          style: context.textStyles.labelSmall?.copyWith(
                            color: conversation.isUnread ? context.colors.onPrimaryContainer : null,
                          ),
                        ),
                      ],
                    ],
                  ),
                  AppSpacing.gap2,
                  Text(
                    conversation.subject,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: context.textStyles.bodySmall,
                  ),
                  AppSpacing.gap2,
                  _LastMessage(conversation),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LastMessage extends StatelessWidget {
  const _LastMessage(this.conversation);

  final Conversation conversation;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(
            child: Text(
              conversation.lastMessage ?? 'Aucun message',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: conversation.isUnread
                  ? context.textStyles.bodyMedium?.copyWith(fontWeight: FontWeight.w600)
                  : context.textStyles.bodyMedium?.copyWith(color: context.tokens.neutral),
            ),
          ),
          if (conversation.isUnread) ...[
            AppSpacing.gap8,
            Container(
              width: AppSizes.unreadBadge,
              height: AppSizes.unreadBadge,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: context.colors.primary, shape: BoxShape.circle),
              child: Text(
                '${conversation.unreadCount}',
                semanticsLabel: '${conversation.unreadCount} non lus',
                style: context.textStyles.labelSmall?.copyWith(color: context.colors.onPrimary),
              ),
            ),
          ],
        ],
      );
}
