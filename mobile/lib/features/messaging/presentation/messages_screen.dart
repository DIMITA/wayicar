import 'dart:async';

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
import '../domain/messaging_repository.dart';
import 'messaging_providers.dart';
import 'widgets/conversation_avatar.dart';
import 'widgets/conversation_options.dart';

const _searchDelay = Duration(milliseconds: 300);

/// Figma 13a · Messages.
class MessagesScreen extends ConsumerStatefulWidget {
  const MessagesScreen({super.key, this.archived = false});

  /// The archive, opened from the bottom of the list.
  final bool archived;

  @override
  ConsumerState<MessagesScreen> createState() => _MessagesScreenState();
}

class _MessagesScreenState extends ConsumerState<MessagesScreen> {
  late var _query = ConversationQuery(archived: widget.archived);
  ConversationInbox? _shown;
  Timer? _typing;

  @override
  void dispose() {
    _typing?.cancel();
    super.dispose();
  }

  void _search(String text) {
    _typing?.cancel();
    _typing = Timer(_searchDelay, () => setState(() => _query = _query.copyWith(text: text.trim())));
  }

  void _show({required bool unreadOnly}) => setState(() => _query = _query.copyWith(unreadOnly: unreadOnly));

  @override
  Widget build(BuildContext context) {
    final inbox = ref.watch(conversationsProvider(_query));
    // The list stays while a search or a next page loads.
    final shown = _shown = inbox.value ?? (inbox.hasError ? null : _shown);
    final unread = shown?.unreadTotal ?? 0;
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      body: SafeArea(
        bottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.s16, AppSpacing.s8, AppSpacing.s16, AppSpacing.s16),
              child: Semantics(header: true, child: Text(widget.archived ? 'Archives' : 'Messages', style: context.textStyles.headlineMedium)),
            ),
            Padding(
              padding: AppSpacing.screenHorizontal,
              child: _SearchField(onChanged: _search),
            ),
            AppSpacing.gap8,
            if (!widget.archived)
              ChipRow(children: [
                SelectableChip(
                  label: 'Toutes',
                  selected: !_query.unreadOnly,
                  onTap: () => _show(unreadOnly: false),
                ),
                SelectableChip(
                  label: unread > 0 ? 'Non lues ($unread)' : 'Non lues',
                  selected: _query.unreadOnly,
                  onTap: () => _show(unreadOnly: true),
                ),
              ]),
            Expanded(
              child: switch ((shown, inbox.error)) {
                (final value?, _) => RefreshIndicator(
                    onRefresh: () => ref.refresh(conversationsProvider(_query).future),
                    child: _ConversationList(
                      value,
                      query: _query,
                      onMore: () => setState(() => _query = _query.copyWith(pages: _query.pages + 1)),
                    ),
                  ),
                (_, final error?) => ErrorView(
                    message: error is AppFailure ? error.message : AppFailure.unknownMessage,
                    onRetry: () => ref.invalidate(conversationsProvider(_query)),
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
  const _ConversationList(this.inbox, {required this.query, required this.onMore});

  final ConversationInbox inbox;
  final ConversationQuery query;
  final VoidCallback onMore;

  List<Conversation> get conversations => inbox.items;

  String get _emptyText {
    if (query.isFiltered) return 'Aucune conversation ne correspond.';
    return query.archived ? 'Aucune conversation archivée.' : 'Vos conversations apparaîtront ici.';
  }

  @override
  Widget build(BuildContext context) => ListView(
        padding: AppSpacing.screenPadding,
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (conversations.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s32),
              child: Text(
                _emptyText,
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
          if (inbox.hasMore) TextButton(onPressed: onMore, child: const Text('Afficher plus de conversations')),
          if (!query.archived && inbox.archivedTotal > 0)
            TextButton(
              onPressed: () => context.push(AppRoutes.archivedMessages),
              child: Text('Conversations archivées (${inbox.archivedTotal})'),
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
      onLongPress: () => showConversationOptions(context, ref, conversation),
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
                          semanticsLabel: conversation.isPinned ? '${conversation.name}, épinglée' : null,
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
