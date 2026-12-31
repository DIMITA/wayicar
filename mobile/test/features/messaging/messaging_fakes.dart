import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/messaging/data/messaging_data_providers.dart';
import 'package:wayicar/features/messaging/domain/messaging_repository.dart';
import 'package:wayicar/shared/media/image_upload_processor.dart';
import 'package:wayicar/shared/media/photo_capture.dart';

import 'package:wayicar/features/assistant/assistant_repository.dart';
import 'package:wayicar/shared/media/voice_player.dart';
import 'package:wayicar/shared/media/voice_recorder.dart';

import '../payments/payment_fakes.dart';

class MockMessagingRepository extends Mock implements MessagingRepository {}

class MockChatCapture extends Mock implements PhotoCapture {}

class MockChatProcessor extends Mock implements ImageUploadProcessor {}

class FakeVoiceRecorder implements VoiceRecorder {
  bool allowed = true;
  int cancelled = 0;
  Duration duration = const Duration(seconds: 4);

  @override
  Future<bool> start() async => allowed;

  @override
  Future<VoiceRecording?> stop() async => VoiceRecording(Uint8List(3), duration);

  @override
  Future<void> cancel() async => cancelled++;
}

class FakeVoicePlayer implements VoicePlayer {
  final played = <Uint8List>[];
  Completer<void> _end = Completer();

  @override
  Future<void> play(Uint8List bytes) {
    played.add(bytes);
    _end = Completer();
    return _end.future;
  }

  @override
  Future<void> stop() async {
    if (!_end.isCompleted) _end.complete();
  }

  @override
  Future<void> dispose() async {}
}

class _FakeUpload extends Fake implements UploadFile {}

void registerMessagingFallbacks() {
  registerFallbackValue(const ConversationQuery());
  registerFallbackValue(const MessagingPreferences());
  registerFallbackValue(CaptureSource.gallery);
  registerFallbackValue(_FakeUpload());
}

Map<String, dynamic> conversationJson({
  String bookingId = 'b1',
  String name = 'Koffi',
  String role = 'RENTER',
  String status = 'CONFIRMED',
  int unread = 0,
  Map<String, dynamic>? lastMessage,
  Map<String, dynamic> extra = const {},
}) =>
    {
      'bookingId': bookingId,
      'reference': 'WAY-1',
      'status': status,
      'role': role,
      'startAt': '2026-11-02T08:00:00.000Z',
      'endAt': '2026-11-04T08:00:00.000Z',
      'counterpart': {'firstName': name},
      'vehicle': {'id': 'v1', 'title': 'Toyota Corolla', 'mainPhotoUrl': null, 'timezone': 'Africa/Porto-Novo'},
      'pinned': false,
      'archived': false,
      'unreadCount': unread,
      'lastMessage': lastMessage,
      'open': true,
      'contactsAllowed': true,
      'canBlock': false,
      'blockedByMe': false,
      'canWrite': true,
      'phone': null,
      ...extra,
    };

Map<String, dynamic> messageJson(int sequence, String? body, {bool isMine = false, Map<String, dynamic> extra = const {}}) => {
      'id': 'm$sequence',
      'sequence': '$sequence',
      'body': body,
      'hidden': false,
      'masked': false,
      'automatic': false,
      'attachment': null,
      'readAt': null,
      'isMine': isMine,
      'reported': false,
      'createdAt': '2026-10-20T08:${'$sequence'.padLeft(2, '0')}:00.000Z',
      ...extra,
    };

Map<String, dynamic> threadJson({
  List<Map<String, dynamic>> messages = const [],
  List<Map<String, dynamic>> events = const [],
  Map<String, dynamic>? conversation,
  bool hasMore = false,
}) =>
    {
      'conversation': conversation ?? conversationJson(),
      'messages': messages,
      'events': events,
      'hasMore': hasMore,
    };

Map<String, dynamic> inboxJson(List<Map<String, dynamic>> items, {int unread = 0, int archived = 0, int? total}) => {
      'items': items,
      'page': 1,
      'pageSize': 20,
      'total': total ?? items.length,
      'unreadTotal': unread,
      'archivedTotal': archived,
    };

/// The messaging API of a screen test: no conversation, no quick reply, no
/// re-read unless told otherwise.
class MessagingFakes {
  MessagingFakes() {
    registerMessagingFallbacks();
    showInbox([]);
    showThread(threadJson());
    when(repository.preferences).thenAnswer((_) async => const Success(MessagingPreferences()));
    when(() => repository.markRead(any())).thenAnswer((_) async => const Success(null));
    when(() => repository.send(any(), any(), idempotencyKey: any(named: 'idempotencyKey')))
        .thenAnswer((_) async => const Success(null));
    when(() => repository.arrange(any(), pinned: any(named: 'pinned'), archived: any(named: 'archived')))
        .thenAnswer((_) async => const Success(null));
    when(() => repository.setBlocked(any(), blocked: any(named: 'blocked')))
        .thenAnswer((_) async => const Success(null));
    when(() => repository.report(any(), any(), any())).thenAnswer((_) async => const Success(null));
    when(() => capture.delete(any())).thenAnswer((_) async {});
  }

  final repository = MockMessagingRepository();
  final capture = MockChatCapture();
  final processor = MockChatProcessor();
  final store = InMemoryOfflineCopyStore();
  final opened = <Uri>[];
  final recorder = FakeVoiceRecorder();
  final player = FakeVoicePlayer();

  /// The model server is configured.
  bool hasAssistant = false;

  void showInbox(List<Map<String, dynamic>> items, {int unread = 0, int archived = 0, int? total}) =>
      when(() => repository.conversations(any(), page: any(named: 'page')))
          .thenAnswer((_) async => Success(inboxJson(items, unread: unread, archived: archived, total: total)));

  void showThread(Map<String, dynamic> json) =>
      when(() => repository.thread(any(), before: any(named: 'before'))).thenAnswer((_) async => Success(json));

  List<Override> get overrides => [
        messagingRepositoryProvider.overrideWithValue(repository),
        messagingLocalStoreProvider.overrideWithValue(store),
        chatPollIntervalProvider.overrideWithValue(null),
        voiceRecorderProvider.overrideWithValue(recorder),
        voicePlayerProvider.overrideWithValue(player),
        hasAssistantProvider.overrideWithValue(hasAssistant),
        chatPhotoCaptureProvider.overrideWithValue(capture),
        chatPhotoProcessorProvider.overrideWithValue(processor),
        externalLauncherProvider.overrideWithValue((uri) async {
          opened.add(uri);
          return true;
        }),
      ];
}
