import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/messaging/domain/conversation.dart';
import 'package:wayicar/features/messaging/domain/messaging_repository.dart';
import 'package:wayicar/features/messaging/presentation/chat_controller.dart';
import 'package:wayicar/features/messaging/presentation/conversation_screen.dart';
import 'package:wayicar/features/messaging/presentation/messages_screen.dart';
import 'package:wayicar/features/messaging/presentation/quick_replies_screen.dart';
import 'package:wayicar/shared/media/photo_capture.dart';

import '../../helpers/pump_app.dart';
import '../bookings/booking_fakes.dart';
import '../bookings/booking_screen_harness.dart';
import 'messaging_fakes.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;
  late MockMessagingRepository repository;

  setUp(() {
    harness = BookingHarness();
    repository = harness.messaging.repository;
  });

  group('list', () {
    testWidgets('shows the last message and opens the conversation', (tester) async {
      harness.messaging.showInbox([
        conversationJson(unread: 2, lastMessage: messageJson(1, 'Bonjour')),
        conversationJson(bookingId: 'b2', name: 'Awa', lastMessage: messageJson(2, null, isMine: true)),
      ], unread: 1);
      await harness.pump(tester, const MessagesScreen(), stubs: [AppRoutes.conversationPattern]);

      expect(find.text('Toyota Corolla · 2 → 4 nov.'), findsNWidgets(2));
      expect(find.text('Non lues (1)'), findsOneWidget);
      expect(find.text('Vous : Pièce jointe'), findsOneWidget);
      await tester.tap(find.text('Bonjour'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.conversationPattern)), findsOneWidget);
    });

    testWidgets('« Non lues » and the search ask the API', (tester) async {
      await harness.pump(tester, const MessagesScreen());
      expect(find.text('Vos conversations apparaîtront ici.'), findsOneWidget);

      await tester.tap(find.text('Non lues'));
      await tester.enterText(find.byType(TextField), ' siège ');
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pumpAndSettle();
      verify(() => repository.conversations(const ConversationQuery(text: 'siège', unreadOnly: true), page: 1));
      expect(find.text('Aucune conversation ne correspond.'), findsOneWidget);
    });

    testWidgets('loads the next page and leads to the archive', (tester) async {
      harness.messaging.showInbox([conversationJson()], total: 30, archived: 2);
      await harness.pump(tester, const MessagesScreen(), stubs: [AppRoutes.archivedMessages]);
      await tester.tap(find.text('Afficher plus de conversations'));
      await tester.pumpAndSettle();
      verify(() => repository.conversations(any(), page: 2));

      await tester.tap(find.text('Conversations archivées (2)'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.archivedMessages)), findsOneWidget);
    });

    testWidgets('a long press archives', (tester) async {
      harness.messaging.showInbox([conversationJson()]);
      await harness.pump(tester, const MessagesScreen());
      await tester.longPress(find.text('Koffi'));
      await tester.pumpAndSettle();
      expect(find.text('Bloquer cette personne'), findsNothing, reason: 'never during a rental');
      await tester.tap(find.text('Archiver'));
      await tester.pumpAndSettle();
      verify(() => repository.arrange('b1', archived: true)).called(1);
    });

    testWidgets('offline, the last list read stays readable', (tester) async {
      harness.messaging.showInbox([conversationJson(lastMessage: messageJson(1, 'Bonjour'))]);
      await harness.pump(tester, const MessagesScreen());
      when(() => repository.conversations(any(), page: any(named: 'page')))
          .thenAnswer((_) async => const Failure(offlineFailure));
      await tester.pumpWidget(const SizedBox());
      await harness.pump(tester, const MessagesScreen());
      expect(find.text('Bonjour'), findsOneWidget);
    });
  });

  group('conversation', () {
    const screen = ConversationScreen(bookingId: 'b1');

    testWidgets('mixes messages and steps, and marks them as read once', (tester) async {
      harness.messaging.showThread(threadJson(
        messages: [messageJson(5, 'Bonjour'), messageJson(9, 'À demain', isMine: true, extra: {'readAt': '2026-10-20T09:00:00Z'})],
        events: [
          {'id': 'e1', 'text': 'Demande acceptée', 'tone': 'INFORMATION', 'createdAt': '2026-10-20T08:07:00.000Z'},
        ],
      ));
      await harness.pump(tester, screen);

      final tops = [
        for (final text in ['Bonjour', 'Demande acceptée', 'À demain']) tester.getTopLeft(find.text(text)).dy,
      ];
      expect(tops, orderedEquals([...tops]..sort()));
      expect(find.textContaining('· Lu'), findsOneWidget);
      verify(() => repository.markRead('b1')).called(1);
    });

    testWidgets('sends the text once and clears the field', (tester) async {
      await harness.pump(tester, screen);
      expect(find.byTooltip('Envoyer'), findsNothing);
      await tester.enterText(find.byType(TextField), ' Bonjour ');
      await tester.pump();
      harness.messaging.showThread(threadJson(messages: [messageJson(1, 'Bonjour', isMine: true)]));
      await tester.tap(find.byTooltip('Envoyer'));
      await tester.pumpAndSettle();

      verify(() => repository.send('b1', 'Bonjour', idempotencyKey: any(named: 'idempotencyKey'))).called(1);
      expect(find.text('Bonjour'), findsOneWidget);
      expect(find.byTooltip('Message vocal'), findsOneWidget);
    });

    testWidgets('a cut network keeps the message, sent later with the same key', (tester) async {
      final keys = <String>[];
      var online = false;
      when(() => repository.send(any(), any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer((call) async {
        keys.add(call.namedArguments[#idempotencyKey] as String);
        return online ? const Success(null) : const Failure(offlineFailure);
      });
      await harness.pump(tester, screen);
      await tester.enterText(find.byType(TextField), 'Bonjour');
      await tester.testTextInput.receiveAction(TextInputAction.send);
      await tester.pumpAndSettle();
      expect(find.text('En attente d’envoi'), findsOneWidget);

      // The app is closed, then opened again with the network back.
      await tester.pumpWidget(const SizedBox());
      online = true;
      await harness.pump(tester, screen);
      expect(keys, hasLength(2));
      expect(keys.toSet(), hasLength(1));
      expect(find.text('En attente d’envoi'), findsNothing);
    });

    testWidgets('a refused message says so and can be dropped', (tester) async {
      when(() => repository.send(any(), any(), idempotencyKey: any(named: 'idempotencyKey')))
          .thenAnswer((_) async => Failure(bookingFailure('MESSAGE_TOO_MANY', 'Trop de messages.', status: 429)));
      await harness.pump(tester, screen);
      await tester.enterText(find.byType(TextField), 'Bonjour');
      await tester.testTextInput.receiveAction(TextInputAction.send);
      await tester.pumpAndSettle();
      expect(find.text('Non envoyé · Touchez pour réessayer'), findsOneWidget);

      await tester.tap(find.text('Bonjour'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Supprimer ce message'));
      await tester.pumpAndSettle();
      expect(find.text('Bonjour'), findsNothing);
    });

    testWidgets('calls and continues on WhatsApp only with a number', (tester) async {
      harness.messaging.showThread(threadJson(conversation: conversationJson(extra: {'phone': '+2290197124567'})));
      await harness.pump(tester, screen);
      await tester.tap(find.byTooltip('Appeler'));
      await tester.tap(find.text('Continuer sur WhatsApp'));
      await tester.pumpAndSettle();
      expect(harness.messaging.opened, [Uri.parse('tel:+2290197124567'), Uri.parse('https://wa.me/2290197124567')]);
    });

    testWidgets('no number before the payment', (tester) async {
      harness.messaging.showThread(
        threadJson(conversation: conversationJson(status: 'PENDING_OWNER', extra: {'contactsAllowed': false})),
      );
      await harness.pump(tester, screen);
      expect(find.text('Continuer sur WhatsApp'), findsNothing);
      await tester.tap(find.byTooltip('Appeler'));
      await tester.pump();
      expect(find.textContaining('une fois la réservation payée'), findsOneWidget);
      expect(harness.messaging.opened, isEmpty);
    });

    testWidgets('sends a photo picked in the gallery', (tester) async {
      when(() => harness.messaging.capture.capture(any())).thenAnswer((_) async => '/tmp/photo.jpg');
      when(() => harness.messaging.processor.prepare(any())).thenAnswer(
        (_) async => UploadFile(bytes: Uint8List(1), fileName: 'photo.jpg', mediaType: 'image/jpeg'),
      );
      when(() => repository.sendFile(any(), any(), idempotencyKey: any(named: 'idempotencyKey')))
          .thenAnswer((_) async => const Success(null));
      await harness.pump(tester, screen);
      await tester.tap(find.byTooltip('Joindre un fichier'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Choisir dans la galerie'));
      await tester.pumpAndSettle();
      verify(() => harness.messaging.capture.capture(CaptureSource.gallery)).called(1);
      verify(() => repository.sendFile('b1', any(), idempotencyKey: any(named: 'idempotencyKey'))).called(1);
      verify(() => harness.messaging.capture.delete('/tmp/photo.jpg')).called(1);
    });

    testWidgets('reports a message received, with a reason', (tester) async {
      harness.messaging.showThread(threadJson(messages: [messageJson(1, 'Payez en espèces')]));
      await harness.pump(tester, screen);
      await tester.longPress(find.text('Payez en espèces'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Signaler ce message'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).last, 'Paiement hors application');
      await tester.pumpAndSettle();
      await tester.tap(find.text('Signaler'));
      await tester.pumpAndSettle();
      verify(() => repository.report('b1', 'm1', 'Paiement hors application')).called(1);
    });

    testWidgets('a closed conversation is read only', (tester) async {
      harness.messaging.showThread(threadJson(
        messages: [messageJson(1, 'Bonjour')],
        conversation: conversationJson(status: 'COMPLETED', extra: {'canWrite': false}),
      ));
      await harness.pump(tester, screen);
      expect(find.text('Bonjour'), findsOneWidget);
      expect(find.byType(TextField), findsNothing);
      expect(find.textContaining('Cette conversation est close'), findsOneWidget);
    });

    testWidgets('blocks after a confirmation', (tester) async {
      harness.messaging.showThread(
        threadJson(conversation: conversationJson(status: 'COMPLETED', extra: {'canBlock': true})),
      );
      await harness.pump(tester, screen);
      await tester.tap(find.text('Koffi'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Bloquer cette personne'));
      await tester.pumpAndSettle();
      verifyNever(() => repository.setBlocked(any(), blocked: any(named: 'blocked')));
      await tester.tap(find.text('Bloquer'));
      await tester.pumpAndSettle();
      verify(() => repository.setBlocked('b1', blocked: true)).called(1);
    });

    testWidgets('loads the messages before', (tester) async {
      harness.messaging.showThread(threadJson(messages: [messageJson(5, 'cinq')], hasMore: true));
      when(() => repository.thread('b1', before: '5'))
          .thenAnswer((_) async => Success(threadJson(messages: [messageJson(4, 'quatre')])));
      await harness.pump(tester, screen);
      await tester.tap(find.text('Afficher les messages précédents'));
      await tester.pumpAndSettle();
      expect(find.text('quatre'), findsOneWidget);
      expect(find.text('cinq'), findsOneWidget);
      expect(find.text('Afficher les messages précédents'), findsNothing);
    });

    testWidgets('a quick reply fills the field without sending it', (tester) async {
      when(repository.preferences)
          .thenAnswer((_) async => const Success(MessagingPreferences(quickReplies: ['Bien reçu !'])));
      await harness.pump(tester, screen);
      await tester.tap(find.text('Bien reçu !'));
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(find.byType(TextField)).controller!.text, 'Bien reçu !');
      verifyNever(() => repository.send(any(), any(), idempotencyKey: any(named: 'idempotencyKey')));
    });
  });

  testWidgets('quick replies: one per line', (tester) async {
    when(() => repository.savePreferences(any())).thenAnswer((_) async => const Success(MessagingPreferences()));
    await harness.pump(tester, const QuickRepliesScreen());
    await tester.enterText(find.byType(TextField).first, 'Bonjour\n\n Merci ');
    await tester.enterText(find.byType(TextField).last, 'Je réponds ce soir');
    await tester.tap(find.text('Enregistrer'));
    await tester.pumpAndSettle();
    final saved = verify(() => repository.savePreferences(captureAny())).captured.single as MessagingPreferences;
    expect(saved.quickReplies, ['Bonjour', 'Merci']);
    expect(saved.autoReply, 'Je réponds ce soir');
  });

  test('initials', () {
    Conversation named(String name) => Conversation.fromJson(conversationJson(name: name));
    expect(named('Sènan H.').initials, 'SH');
    expect(named('Awa').initials, 'A');
    expect(named('').initials, '');
  });

  test('steps older than the first message loaded wait for the previous page', () {
    final page = ChatPage.fromJson(threadJson(
      messages: [messageJson(5, 'cinq')],
      events: [
        {'id': 'e', 'text': 'Demande envoyée', 'tone': 'INFORMATION', 'createdAt': '2026-10-20T08:01:00.000Z'},
      ],
      hasMore: true,
    ));
    expect(ChatState(page: page).entries, hasLength(1));
  });
}
