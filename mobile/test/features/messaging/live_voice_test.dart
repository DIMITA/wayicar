import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/live_channel.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/messaging/domain/messaging_repository.dart';
import 'package:wayicar/features/messaging/presentation/conversation_screen.dart';

import '../../helpers/fake_live_channel.dart';
import '../bookings/booking_fakes.dart';
import '../bookings/booking_screen_harness.dart';
import 'messaging_fakes.dart';

/// D-102 · live conversation, voice messages, translation and summary.
void main() {
  setUpAll(registerBookingFallbacks);

  const screen = ConversationScreen(bookingId: 'b1');
  late BookingHarness harness;
  late MockMessagingRepository repository;

  FakeLiveChannel live(WidgetTester tester) =>
      ProviderScope.containerOf(tester.element(find.byType(ConversationScreen))).read(liveChannelProvider)
          as FakeLiveChannel;

  setUp(() {
    harness = BookingHarness();
    repository = harness.messaging.repository;
    when(() => repository.sendFile(
          any(),
          any(),
          idempotencyKey: any(named: 'idempotencyKey'),
          durationMs: any(named: 'durationMs'),
        )).thenAnswer((_) async => const Success(null));
    when(() => repository.translate(any(), any())).thenAnswer((_) async => const Success(null));
  });

  testWidgets('a live event shows the message at once', (tester) async {
    await harness.pump(tester, screen);
    harness.messaging.showThread(threadJson(messages: [messageJson(1, 'Je suis arrivé')]));
    live(tester).emit(const LiveEvent(LiveEventType.message, bookingId: 'autre'));
    await tester.pumpAndSettle();
    expect(find.text('Je suis arrivé'), findsNothing);
    live(tester).emit(const LiveEvent(LiveEventType.message, bookingId: 'b1'));
    await tester.pumpAndSettle();
    expect(find.text('Je suis arrivé'), findsOneWidget);
  });

  testWidgets('shows who is there, or when they were last seen', (tester) async {
    void showCounterpart(Map<String, dynamic> presence) => harness.messaging.showThread(threadJson(
          conversation: conversationJson(extra: {
            'counterpart': {'firstName': 'Koffi', ...presence},
          }),
        ));
    showCounterpart({'online': true, 'lastSeenAt': null});
    await harness.pump(tester, screen);
    expect(find.text('En ligne'), findsOneWidget);

    showCounterpart({'online': false, 'lastSeenAt': '2026-10-13T08:00:00.000Z'});
    live(tester).emit(const LiveEvent(LiveEventType.presence));
    await tester.pumpAndSettle();
    expect(find.textContaining('Vu le 13 oct.'), findsOneWidget);
  });

  group('voice message', () {
    Future<void> record(WidgetTester tester) async {
      await tester.tap(find.byTooltip('Message vocal'));
      await tester.pump();
      await tester.pump(const Duration(seconds: 4));
    }

    testWidgets('is recorded, then sent with its duration', (tester) async {
      await harness.pump(tester, screen);
      await record(tester);
      expect(find.text('Enregistrement · 0:04'), findsOneWidget);
      await tester.tap(find.byTooltip('Envoyer le message vocal'));
      await tester.pumpAndSettle();
      final sent = verify(() => repository.sendFile(
            'b1',
            captureAny(),
            idempotencyKey: any(named: 'idempotencyKey'),
            durationMs: 4000,
          )).captured.single as UploadFile;
      expect(sent.mediaType, 'audio/mp4');
      expect(find.byType(TextField), findsOneWidget);
    });

    testWidgets('stays there after a failure, with the same key', (tester) async {
      when(() => repository.sendFile(
            any(),
            any(),
            idempotencyKey: any(named: 'idempotencyKey'),
            durationMs: any(named: 'durationMs'),
          )).thenAnswer((_) async => const Failure(offlineFailure));
      await harness.pump(tester, screen);
      await record(tester);
      for (var attempt = 0; attempt < 2; attempt++) {
        await tester.tap(find.byTooltip('Envoyer le message vocal'));
        await tester.pumpAndSettle();
        // The message at the bottom goes away.
        await tester.pump(const Duration(seconds: 5));
        await tester.pumpAndSettle();
      }
      final keys = verify(() => repository.sendFile(
            any(),
            any(),
            idempotencyKey: captureAny(named: 'idempotencyKey'),
            durationMs: any(named: 'durationMs'),
          )).captured;
      expect(keys, hasLength(2));
      expect(keys.toSet(), hasLength(1));
      await tester.tap(find.text('Annuler'));
      await tester.pumpAndSettle();
      expect(find.byType(TextField), findsOneWidget);
    });

    testWidgets('explains a refused microphone', (tester) async {
      harness.messaging.recorder.allowed = false;
      await harness.pump(tester, screen);
      await tester.tap(find.byTooltip('Message vocal'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Autorisez l’accès au micro'), findsOneWidget);
      expect(find.byType(TextField), findsOneWidget);
    });

    testWidgets('waits for the payment', (tester) async {
      harness.messaging.showThread(threadJson(conversation: conversationJson(extra: {'contactsAllowed': false})));
      await harness.pump(tester, screen);
      await tester.tap(find.byTooltip('Message vocal'));
      await tester.pumpAndSettle();
      expect(find.textContaining('une fois la réservation payée'), findsOneWidget);
    });

    testWidgets('leaving the screen stops the microphone', (tester) async {
      await harness.pump(tester, screen);
      await record(tester);
      await tester.pumpWidget(const SizedBox());
      expect(harness.messaging.recorder.cancelled, 1);
    });

    testWidgets('is played, then stopped', (tester) async {
      when(() => repository.attachment(any(), any())).thenAnswer((_) async => Success(Uint8List(2)));
      harness.messaging.showThread(threadJson(messages: [
        messageJson(1, null, extra: {
          'attachment': {'mime': 'audio/mp4', 'bytes': 2, 'durationMs': 65000},
        }),
      ]));
      await harness.pump(tester, screen);
      expect(find.text('1:05'), findsOneWidget);
      await tester.tap(find.byTooltip('Écouter le message vocal'));
      await tester.pumpAndSettle();
      expect(harness.messaging.player.played, hasLength(1));
      await tester.tap(find.byTooltip('Arrêter'));
      await tester.pumpAndSettle();
      expect(find.byTooltip('Écouter le message vocal'), findsOneWidget);
    });
  });

  group('language model', () {
    testWidgets('translates a message on demand', (tester) async {
      harness.messaging.hasAssistant = true;
      harness.messaging.showThread(threadJson(messages: [messageJson(1, 'See you at 9')]));
      await harness.pump(tester, screen);
      verifyNever(() => repository.translate(any(), any()));
      await tester.longPress(find.text('See you at 9'));
      await tester.pumpAndSettle();
      harness.messaging.showThread(threadJson(messages: [
        messageJson(1, 'See you at 9', extra: {'translation': 'À 9 h'}),
      ]));
      await tester.tap(find.text('Traduire'));
      await tester.pumpAndSettle();
      verify(() => repository.translate('b1', 'm1')).called(1);
      expect(find.text('See you at 9'), findsOneWidget);
      expect(find.text('À 9 h'), findsOneWidget);
    });

    testWidgets('translates by itself when asked to, once per message', (tester) async {
      harness.messaging.hasAssistant = true;
      when(repository.preferences)
          .thenAnswer((_) async => const Success(MessagingPreferences(autoTranslate: true)));
      harness.messaging.showThread(threadJson(messages: [
        messageJson(1, 'Hello'),
        messageJson(2, 'Bonjour', isMine: true),
      ]));
      await harness.pump(tester, screen);
      live(tester).emit(const LiveEvent(LiveEventType.connected));
      await tester.pumpAndSettle();
      verify(() => repository.translate('b1', 'm1')).called(1);
      verifyNever(() => repository.translate('b1', 'm2'));
    });

    testWidgets('sums up the conversation', (tester) async {
      harness.messaging.hasAssistant = true;
      when(() => repository.summarize('b1')).thenAnswer((_) async => const Success('Remise à 9 h'));
      await harness.pump(tester, screen);
      await tester.tap(find.text('Koffi'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Résumer la conversation'));
      await tester.pumpAndSettle();
      expect(find.text('Remise à 9 h'), findsOneWidget);
    });

    testWidgets('is not offered without a server', (tester) async {
      harness.messaging.showThread(threadJson(messages: [messageJson(1, 'Hello')]));
      await harness.pump(tester, screen);
      await tester.longPress(find.text('Hello'));
      await tester.pumpAndSettle();
      expect(find.text('Traduire'), findsNothing);
    });
  });
}
