import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/connectivity.dart';
import '../../../core/network/idempotency.dart';
import '../../../core/network/live_channel.dart';
import '../../../core/network/multipart_uploader.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/media/photo_capture.dart';
import '../../../shared/media/voice_recorder.dart';
import '../../../shared/state/current_user_id.dart';
import '../../../shared/state/offline_guard.dart';
import '../../assistant/assistant_repository.dart';
import '../data/messaging_data_providers.dart';
import '../domain/conversation.dart';
import '../domain/messaging_repository.dart';
import 'messaging_providers.dart';

/// A text typed but not received by the API yet; [key] never changes, so the
/// same message is not posted twice.
@immutable
class PendingMessage {
  const PendingMessage({required this.key, required this.body, required this.writtenAt, this.failure});

  factory PendingMessage.fromJson(Map<String, dynamic> json) => PendingMessage(
        key: json['key'] as String,
        body: json['body'] as String,
        writtenAt: DateTime.parse(json['writtenAt'] as String),
      );

  final String key;
  final String body;
  final DateTime writtenAt;

  /// Refused by the API: only a tap sends it again.
  final AppFailure? failure;

  Map<String, dynamic> toJson() => {'key': key, 'body': body, 'writtenAt': writtenAt.toUtc().toIso8601String()};

  PendingMessage failedWith(AppFailure? failure) =>
      PendingMessage(key: key, body: body, writtenAt: writtenAt, failure: failure);

  ChatMessage get entry => ChatMessage(
        body,
        writtenAt.toLocal(),
        id: key,
        isMine: true,
        delivery: failure == null ? ChatDelivery.sending : ChatDelivery.failed,
      );
}

@immutable
class ChatState {
  const ChatState({required this.page, this.outbox = const [], this.savedAt, this.loadingOlder = false});

  final ChatPage page;
  final List<PendingMessage> outbox;

  /// Set while the screen shows the offline copy.
  final DateTime? savedAt;
  final bool loadingOlder;

  /// Messages and steps of the booking by date, what is being sent last. Steps
  /// older than the first message loaded wait for the previous page.
  List<ChatEntry> get entries {
    final first = page.hasMore ? page.messages.firstOrNull?.sentAt : null;
    final received = <ChatEntry>[
      ...page.messages,
      for (final event in page.events)
        if (first == null || !event.sentAt.isBefore(first)) event,
    ]..sort((a, b) => a.sentAt.compareTo(b.sentAt));
    return [...received, for (final message in outbox) message.entry];
  }

  ChatState copyWith({
    ChatPage? page,
    List<PendingMessage>? outbox,
    DateTime? Function()? savedAt,
    bool? loadingOlder,
  }) =>
      ChatState(
        page: page ?? this.page,
        outbox: outbox ?? this.outbox,
        savedAt: savedAt == null ? this.savedAt : savedAt(),
        loadingOlder: loadingOlder ?? this.loadingOlder,
      );
}

/// One conversation: the offline copy first, then the API, re-read while the
/// screen is open. Texts wait in a queue kept on the phone; files need the
/// network.
class ChatController extends AsyncNotifier<ChatState> {
  ChatController(this.bookingId);

  static const permissionMessage =
      'Autorisez l’accès à l’appareil photo ou aux photos dans les réglages du téléphone.';
  static const _automaticTranslations = 5;
  static const unreadablePhoto = 'Cette photo est illisible. Choisissez-en une autre.';

  final String bookingId;
  Timer? _poll;
  bool _sending = false;

  MessagingRepository get _repository => ref.read(messagingRepositoryProvider);
  String get _copyKey => 'thread:$bookingId';
  String get _outboxKey => 'outbox:$bookingId';

  @override
  Future<ChatState> build() async {
    ref.watch(currentUserIdProvider);
    ref.onDispose(() => _poll?.cancel());
    ref.listen(isOfflineProvider, (wasOffline, isOffline) {
      if (wasOffline == true && !isOffline) unawaited(_resume());
    });
    final live = ref.watch(liveChannelProvider);
    if (ref.read(chatPollIntervalProvider) case final interval?) {
      _poll = Timer.periodic(interval, (_) {
        if (!live.isConnected) unawaited(refresh());
      });
    }
    final events = live.events.where((event) => event.concerns(bookingId)).listen((_) => refresh());
    ref.onDispose(events.cancel);
    final outbox = _readOutbox();
    unawaited(Future.microtask(_flush));
    if (_readCopy() case (final page, final savedAt)?) {
      unawaited(Future.microtask(refresh));
      return ChatState(page: page, outbox: outbox, savedAt: savedAt);
    }
    return switch (await _repository.thread(bookingId)) {
      Success(:final value) => ChatState(page: _received(value), outbox: outbox),
      Failure(:final failure) => throw failure,
    };
  }

  Future<void> refresh() async {
    if (!state.hasValue) return;
    final result = await _repository.thread(bookingId);
    if (!ref.mounted) return;
    if ((result, state.value) case (Success(:final value), final current?)) {
      state = AsyncData(current.copyWith(page: _merge(current.page, _received(value)), savedAt: () => null));
    }
  }

  Future<AppFailure?> loadOlder() async {
    final current = state.value;
    final before = current?.page.messages.firstOrNull?.sequence;
    if (current == null || before == null || !current.page.hasMore || current.loadingOlder) return null;
    state = AsyncData(current.copyWith(loadingOlder: true));
    final result = await _repository.thread(bookingId, before: before);
    if (!ref.mounted) return null;
    final latest = state.requireValue;
    switch (result) {
      case Success(:final value):
        final older = ChatPage.fromJson(value);
        final page = ChatPage(
          conversation: latest.page.conversation,
          events: latest.page.events,
          messages: [...older.messages, ...latest.page.messages],
          hasMore: older.hasMore,
        );
        state = AsyncData(latest.copyWith(page: page, loadingOlder: false));
        return null;
      case Failure(:final failure):
        state = AsyncData(latest.copyWith(loadingOlder: false));
        return failure;
    }
  }

  /// Shown at once, sent as soon as the network allows.
  void send(String text) {
    final body = text.trim();
    if (body.isEmpty || !state.hasValue) return;
    _setOutbox([
      ...state.requireValue.outbox,
      PendingMessage(key: newIdempotencyKey(), body: body, writtenAt: ref.read(clockProvider)()),
    ]);
    unawaited(_flush());
  }

  void retry(String key) {
    _setOutbox([
      for (final message in state.requireValue.outbox) message.key == key ? message.failedWith(null) : message,
    ]);
    unawaited(_flush());
  }

  void discard(String key) =>
      _setOutbox(state.requireValue.outbox.where((message) => message.key != key).toList());

  /// Null when sent or cancelled.
  Future<AppFailure?> sendPhoto(CaptureSource source) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final capture = ref.read(chatPhotoCaptureProvider);
    final String? path;
    try {
      path = await capture.capture(source);
    } on PlatformException {
      return const AppFailure(code: 'PERMISSION_DENIED', message: permissionMessage);
    }
    if (path == null) return null;
    final file = await ref.read(chatPhotoProcessorProvider).prepare(path);
    await capture.delete(path);
    if (file == null) return const AppFailure(code: 'PHOTO_UNREADABLE', message: unreadablePhoto);
    return _call(() => _repository.sendFile(bookingId, file, idempotencyKey: newIdempotencyKey()));
  }

  /// Null when sent. [idempotencyKey] stays the same when tried again.
  Future<AppFailure?> sendVoice(VoiceRecording recording, {required String idempotencyKey}) => _call(
        () => _repository.sendFile(
          bookingId,
          UploadFile(bytes: recording.bytes, fileName: 'vocal.m4a', mediaType: 'audio/mp4'),
          idempotencyKey: idempotencyKey,
          durationMs: recording.duration.inMilliseconds,
        ),
      );

  Future<AppFailure?> translate(String messageId) => _call(() => _repository.translate(bookingId, messageId));

  /// Each message is asked once per opening: a refusal is not insisted upon.
  final _asked = <String>{};

  Future<void> _translateReceived(ChatPage page) async {
    if (!ref.read(hasAssistantProvider)) return;
    final waiting = page.messages.where((message) => message.canTranslate && !_asked.contains(message.id)).toList();
    final recent = waiting.reversed.take(_automaticTranslations).toList();
    if (recent.isEmpty) return;
    _asked.addAll(recent.map((message) => message.id));
    final MessagingPreferences preferences;
    try {
      preferences = await ref.read(messagingPreferencesProvider.future);
    } on AppFailure {
      return;
    }
    if (!preferences.autoTranslate) return;
    for (final message in recent) {
      if (!ref.mounted) return;
      if (await _repository.translate(bookingId, message.id) is Failure<void>) return;
    }
    if (ref.mounted) await refresh();
  }

  Future<AppFailure?> report(String messageId, String reason) =>
      _call(() => _repository.report(bookingId, messageId, reason));

  Future<AppFailure?> setBlocked({required bool blocked}) =>
      _call(() => _repository.setBlocked(bookingId, blocked: blocked));

  Future<AppFailure?> _call(Future<Result<void>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (result case Failure(:final failure)) return failure;
    if (ref.mounted) await refresh();
    return null;
  }

  Future<void> _resume() async {
    await _flush();
    if (ref.mounted) await refresh();
  }

  /// In order, one at a time. A network failure keeps the rest for later; a
  /// refusal is shown on the message, the next ones go on.
  Future<void> _flush() async {
    if (_sending) return;
    _sending = true;
    try {
      while (ref.mounted) {
        final outbox = state.value?.outbox ?? _readOutbox();
        final next = outbox.where((message) => message.failure == null).firstOrNull;
        if (next == null || ref.read(isOfflineProvider)) return;
        final result = await _repository.send(bookingId, next.body, idempotencyKey: next.key);
        if (!ref.mounted) return;
        if (result case Failure(:final failure)) {
          if (failure.isNetwork) return;
          _replace(next.key, next.failedWith(failure));
          continue;
        }
        await refresh();
        if (!ref.mounted) return;
        _replace(next.key, null);
        ref.invalidate(conversationsProvider);
      }
    } finally {
      _sending = false;
    }
  }

  void _replace(String key, PendingMessage? replacement) {
    final outbox = state.value?.outbox ?? _readOutbox();
    _setOutbox([for (final message in outbox) if (message.key == key) ?replacement else message]);
  }

  void _setOutbox(List<PendingMessage> outbox) {
    if (state.value case final current?) state = AsyncData(current.copyWith(outbox: outbox));
    _write(_outboxKey, [for (final message in outbox) message.toJson()]);
  }

  /// Keeps the older pages already on screen; the first page is the truth.
  ChatPage _merge(ChatPage shown, ChatPage latest) {
    final first = latest.messages.firstOrNull?.sequence;
    if (first == null) return latest;
    final older = shown.messages.where((message) => int.parse(message.sequence!) < int.parse(first)).toList();
    return ChatPage(
      conversation: latest.conversation,
      events: latest.events,
      messages: [...older, ...latest.messages],
      hasMore: older.isEmpty ? latest.hasMore : shown.hasMore,
    );
  }

  ChatPage _received(Map<String, dynamic> json) {
    _write(_copyKey, json);
    final page = ChatPage.fromJson(json);
    unawaited(_translateReceived(page));
    if (page.messages.any((message) => !message.isMine && !message.isHidden)) unawaited(_markRead(page));
    return page;
  }

  String? _lastRead;

  Future<void> _markRead(ChatPage page) async {
    final last = page.messages.last.sequence;
    if (last == _lastRead) return;
    _lastRead = last;
    final result = await _repository.markRead(bookingId);
    if (!ref.mounted) return;
    if (result is Failure<void>) {
      _lastRead = null;
    } else {
      ref.invalidate(conversationsProvider);
    }
  }

  (ChatPage, DateTime)? _readCopy() {
    final copy = _read(_copyKey);
    if (copy == null) return null;
    try {
      return (ChatPage.fromJson(copy.value! as Map<String, dynamic>), copy.savedAt);
    } on TypeError {
      return null;
    }
  }

  List<PendingMessage> _readOutbox() {
    final json = _read(_outboxKey)?.value;
    return json is List ? json.cast<Map<String, dynamic>>().map(PendingMessage.fromJson).toList() : const [];
  }

  ({Object? value, DateTime savedAt})? _read(String key) {
    final userId = ref.read(currentUserIdProvider);
    final copy = userId == null ? null : ref.read(messagingLocalStoreProvider).read(userId, key);
    return copy == null ? null : (value: copy.value, savedAt: copy.savedAt);
  }

  void _write(String key, Object? value) {
    final userId = ref.read(currentUserIdProvider);
    if (userId == null) return;
    unawaited(ref.read(messagingLocalStoreProvider).write(userId, key, value, ref.read(clockProvider)()));
  }
}

final chatProvider =
    AsyncNotifierProvider.autoDispose.family<ChatController, ChatState, String>(ChatController.new);

final conversationProvider = Provider.autoDispose.family<AsyncValue<Conversation>, String>(
  (ref, bookingId) => ref.watch(chatProvider(bookingId)).whenData((chat) => chat.page.conversation),
);

final chatEntriesProvider = Provider.autoDispose.family<List<ChatEntry>, String>(
  (ref, bookingId) => ref.watch(chatProvider(bookingId)).value?.entries ?? const [],
);

/// (booking, message)
final chatAttachmentProvider = FutureProvider.autoDispose.family<Uint8List, (String, String)>((ref, key) async {
  return switch (await ref.watch(messagingRepositoryProvider).attachment(key.$1, key.$2)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
