import 'package:flutter/foundation.dart';

import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import 'conversation.dart';

/// What the list shows: every conversation, the unread ones or the archive.
@immutable
class ConversationQuery {
  const ConversationQuery({this.text = '', this.unreadOnly = false, this.archived = false, this.pages = 1});

  final String text;
  final bool unreadOnly;
  final bool archived;

  /// Pages shown so far.
  final int pages;

  String get filter => archived ? 'ARCHIVED' : (unreadOnly ? 'UNREAD' : 'ALL');

  bool get isDefault => this == const ConversationQuery();
  bool get isFiltered => text.isNotEmpty || unreadOnly;

  ConversationQuery copyWith({String? text, bool? unreadOnly, int? pages}) => ConversationQuery(
        text: text ?? this.text,
        unreadOnly: unreadOnly ?? this.unreadOnly,
        archived: archived,
        pages: pages ?? 1,
      );

  @override
  bool operator ==(Object other) =>
      other is ConversationQuery &&
      other.text == text &&
      other.unreadOnly == unreadOnly &&
      other.archived == archived &&
      other.pages == pages;

  @override
  int get hashCode => Object.hash(text, unreadOnly, archived, pages);
}

@immutable
class ConversationInbox {
  const ConversationInbox(this.items, {this.unreadTotal = 0, this.archivedTotal = 0, this.hasMore = false});

  factory ConversationInbox.fromJson(Map<String, dynamic> json) {
    final items = (json['items'] as List).cast<Map<String, dynamic>>().map(Conversation.fromJson).toList();
    return ConversationInbox(
      items,
      unreadTotal: json['unreadTotal'] as int? ?? 0,
      archivedTotal: json['archivedTotal'] as int? ?? 0,
      hasMore: (json['page'] as int) * (json['pageSize'] as int) < (json['total'] as int),
    );
  }

  final List<Conversation> items;

  /// Conversations with something to read.
  final int unreadTotal;
  final int archivedTotal;
  final bool hasMore;
}

/// One page of a conversation, oldest first.
@immutable
class ChatPage {
  const ChatPage({
    required this.conversation,
    required this.messages,
    this.events = const [],
    this.hasMore = false,
  });

  factory ChatPage.fromJson(Map<String, dynamic> json) => ChatPage(
        conversation: Conversation.fromJson(json['conversation'] as Map<String, dynamic>),
        messages: (json['messages'] as List).cast<Map<String, dynamic>>().map(ChatMessage.fromJson).toList(),
        events: (json['events'] as List).cast<Map<String, dynamic>>().map(ChatEvent.fromJson).toList(),
        hasMore: json['hasMore'] as bool,
      );

  final Conversation conversation;
  final List<ChatMessage> messages;
  final List<ChatEvent> events;
  final bool hasMore;
}

@immutable
class MessagingPreferences {
  const MessagingPreferences({this.quickReplies = const [], this.autoReply, this.autoTranslate = false});

  factory MessagingPreferences.fromJson(Map<String, dynamic> json) => MessagingPreferences(
        quickReplies: (json['quickReplies'] as List).cast<String>(),
        autoReply: json['autoReply'] as String?,
        autoTranslate: json['autoTranslate'] as bool? ?? false,
      );

  final List<String> quickReplies;
  final String? autoReply;

  /// Messages received are translated without asking.
  final bool autoTranslate;
}

/// Messages of a booking (docs/api/MFC-12.md « Messagerie »).
abstract interface class MessagingRepository {
  /// The JSON of the API: the first page is kept for offline reading.
  Future<Result<Map<String, dynamic>>> conversations(ConversationQuery query, {required int page});

  Future<Result<Map<String, dynamic>>> thread(String bookingId, {String? before});

  Future<Result<void>> send(String bookingId, String body, {required String idempotencyKey});

  Future<Result<void>> sendFile(String bookingId, UploadFile file, {required String idempotencyKey, int? durationMs});

  /// In the language of the settings; the thread then carries it.
  Future<Result<void>> translate(String bookingId, String messageId);

  Future<Result<String>> summarize(String bookingId);

  Future<Result<Uint8List>> attachment(String bookingId, String messageId);

  Future<Result<void>> markRead(String bookingId);

  Future<Result<void>> arrange(String bookingId, {bool? pinned, bool? archived});

  Future<Result<void>> setBlocked(String bookingId, {required bool blocked});

  Future<Result<void>> report(String bookingId, String messageId, String reason);

  Future<Result<MessagingPreferences>> preferences();

  Future<Result<MessagingPreferences>> savePreferences(MessagingPreferences preferences);
}
