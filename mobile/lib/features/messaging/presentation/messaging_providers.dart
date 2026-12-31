import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/messaging_data_providers.dart';
import '../domain/conversation.dart';
import '../domain/messaging_repository.dart';

const _copyKey = 'conversations';

/// Without network, the first page kept on the phone answers the default list.
final conversationsProvider =
    FutureProvider.autoDispose.family<ConversationInbox, ConversationQuery>((ref, query) async {
  final userId = ref.watch(currentUserIdProvider);
  if (userId == null) return const ConversationInbox([]);
  final repository = ref.watch(messagingRepositoryProvider);
  final store = ref.watch(messagingLocalStoreProvider);
  final now = ref.read(clockProvider);
  final items = <Conversation>[];
  for (var page = 1;; page++) {
    switch (await repository.conversations(query, page: page)) {
      case Success(value: final json):
        if (query.isDefault) unawaited(store.write(userId, _copyKey, json, now()));
        final inbox = ConversationInbox.fromJson(json);
        items.addAll(inbox.items);
        if (page < query.pages && inbox.hasMore) continue;
        return ConversationInbox(
          items,
          unreadTotal: inbox.unreadTotal,
          archivedTotal: inbox.archivedTotal,
          hasMore: inbox.hasMore,
        );
      case Failure(:final failure):
        final copy = query.isDefault && failure.isNetwork ? store.read(userId, _copyKey)?.value : null;
        if (copy is Map<String, dynamic>) return ConversationInbox.fromJson(copy);
        throw failure;
    }
  }
});

/// Empty while loading or unreachable: the composer works without them.
final messagingPreferencesProvider = FutureProvider.autoDispose<MessagingPreferences>((ref) async {
  return switch (await ref.watch(messagingRepositoryProvider).preferences()) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
