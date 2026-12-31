import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/bookings/domain/booking_codes.dart';
import 'package:wayicar/features/home/presentation/home_tab.dart';
import 'package:wayicar/features/messaging/domain/conversation.dart';
import 'package:wayicar/features/messaging/domain/messaging_repository.dart';
import 'package:wayicar/features/messaging/presentation/chat_controller.dart';
import 'package:wayicar/features/messaging/presentation/conversation_screen.dart';
import 'package:wayicar/features/messaging/presentation/messages_screen.dart';
import 'package:wayicar/features/messaging/presentation/messaging_providers.dart';

import '../features/bookings/booking_fakes.dart';
import '../features/bookings/booking_screen_harness.dart';
import 'support/capture.dart';

DateTime _on(int day, [int hour = 9, int minute = 0]) => DateTime(2026, 10, day, hour, minute);

Conversation _conversation({
  required String name,
  required String vehicle,
  required String photo,
  required (int, int) days,
  required BookingStatus status,
  required String context,
  required Presence presence,
  required String lastMessage,
  required DateTime lastAt,
  bool isSupport = false,
  int unread = 0,
}) =>
    Conversation(
      bookingId: 'b1',
      name: name,
      vehicleTitle: vehicle,
      vehiclePhotoUrl: photo,
      startAt: _on(days.$1),
      endAt: _on(days.$2),
      status: status,
      context: context,
      presence: presence,
      isSupport: isSupport,
      lastMessage: lastMessage,
      lastMessageAt: lastAt,
      unreadCount: unread,
    );

final _senan = _conversation(
  name: 'Sènan H.',
  vehicle: 'Toyota RAV4',
  photo: 'rav4',
  days: (24, 27),
  status: BookingStatus.confirmed,
  context: 'Code de remise WAY-4827',
  presence: Presence.online,
  lastMessage: 'Vous : Entendu. À samedi !',
  lastAt: _on(20, 9, 16),
);

final _support = _conversation(
  name: 'Wayicar Assistance',
  isSupport: true,
  vehicle: 'Toyota Corolla',
  photo: 'corolla',
  days: (10, 12),
  status: BookingStatus.completed,
  context: 'Location terminée · frais réglés',
  presence: const Presence('Répond en 5 min environ'),
  lastMessage: 'Paiement des frais de retour reçu : 36\u00a0000\u00a0FCFA.',
  lastAt: _on(19, 10, 3),
  unread: 1,
);

final _dispute = _conversation(
  name: 'Sènan H.',
  vehicle: 'Toyota RAV4',
  photo: 'rav4',
  days: (16, 18),
  status: BookingStatus.disputed,
  context: 'Dommage signalé · voir le détail',
  presence: Presence.online,
  lastMessage: 'J’ai signalé une rayure sur le pare-chocs arrière.',
  lastAt: _on(18, 19, 12),
  unread: 1,
);

final _koffi = _conversation(
  name: 'Koffi A.',
  vehicle: 'Hyundai Tucson',
  photo: 'tucson',
  days: (14, 16),
  status: BookingStatus.cancelled,
  context: 'Annulée par le propriétaire',
  presence: const Presence('Vu le 13 oct.'),
  lastMessage: 'Désolé, je dois annuler : le véhicule est au garage.',
  lastAt: _on(13, 8, 52),
  unread: 1,
);

final _afi = _conversation(
  name: 'Afi D.',
  vehicle: 'Toyota Corolla',
  photo: 'corolla',
  days: (10, 12),
  status: BookingStatus.completed,
  context: 'Location terminée',
  presence: const Presence('Vu le 12 oct.'),
  lastMessage: 'Merci, bonne route !',
  lastAt: _on(12, 17, 45),
);

void main() {
  setUpAll(registerBookingFallbacks);

  testWidgets('13a · Messages', (tester) {
    final harness = BookingHarness()..now = _on(20, 9, 41);
    return captureScreen(
      tester,
      name: '13a-messages',
      screen: inTabBar(const MessagesScreen(), HomeTab.messages),
      signedIn: true,
      homeIndicatorBottom: tabBarIndicatorBottom,
      overrides: [
        ...harness.overrides,
        conversationsProvider.overrideWith(
          (ref, query) async => ConversationInbox([_senan, _support, _dispute, _koffi, _afi], unreadTotal: 3),
        ),
      ],
    );
  });

  void chat(String title, String name, Conversation conversation, List<ChatEntry> entries) =>
      testWidgets(title, (tester) {
        final harness = BookingHarness()..now = _on(20, 9, 41);
        return captureScreen(
          tester,
          name: name,
          screen: const ConversationScreen(bookingId: 'b1'),
          signedIn: true,
          overrides: [
            ...harness.overrides,
            conversationProvider('b1').overrideWithValue(AsyncData(conversation)),
            chatEntriesProvider('b1').overrideWithValue(entries),
            chatProvider('b1').overrideWithBuild((ref, _) => Completer<ChatState>().future),
          ],
        );
      });

  chat('13b · Conversation', '13b-conversation', _senan, [
    ChatEvent('Paiement reçu · réservation confirmée', _on(20, 9), kind: ChatEventKind.success),
    ChatMessage(
      'Bonjour Boris, merci pour la réservation ! Je serai à Fidjrossè samedi à 9\u00a0h.',
      _on(20, 9, 12),
    ),
    ChatMessage('Parfait, merci. Le plein sera fait ?', _on(20, 9, 14), isMine: true, isRead: true),
    ChatMessage('Oui, réservoir plein. Merci de le rendre au même niveau.', _on(20, 9, 15)),
    ChatMessage('Entendu. À samedi !', _on(20, 9, 16), isMine: true, isRead: true),
  ]);

  chat('13c · Wayicar Assistance', '13c-conversation-wayicar-assistance', _support, [
    ChatEvent('Location terminée · 2 frais validés', _on(19, 10), kind: ChatEventKind.done),
    ChatMessage(
      'Bonjour Boris, les frais de retour s’élèvent à 36\u00a0000\u00a0FCFA. Le détail est dans votre réservation.',
      _on(19, 10, 2),
    ),
    ChatMessage(
      'Paiement des frais de retour reçu : 36\u00a0000\u00a0FCFA. Votre location est clôturée.',
      _on(19, 10, 3),
    ),
  ]);

  chat('13d · Sènan, litige', '13d-conversation-senan-litige', _dispute, [
    ChatMessage(
      'La voiture est au parking de Fidjrossè, les clés sont avec le gardien.',
      _on(18, 18, 40),
      isMine: true,
      isRead: true,
    ),
    ChatMessage('Merci, bien reçue. En faisant le tour, j’ai vu une marque à l’arrière.', _on(18, 19, 8)),
    ChatMessage('J’ai signalé une rayure sur le pare-chocs arrière.', _on(18, 19, 12)),
    ChatEvent('Dommage signalé · répondez avant le 20 oct.', _on(18, 19, 13), kind: ChatEventKind.warning),
  ]);

  chat('13e · Koffi', '13e-conversation-koffi', _koffi, [
    ChatMessage('Bonjour, je récupère le Tucson demain à 9\u00a0h ?', _on(13, 8, 30), isMine: true, isRead: true),
    ChatMessage('Désolé, je dois annuler : le véhicule est au garage.', _on(13, 8, 52)),
    ChatEvent('Annulée par Koffi · remboursement effectué', _on(13, 8, 53), kind: ChatEventKind.information),
  ]);

  chat('13f · Afi', '13f-conversation-afi', _afi, [
    ChatMessage(
      'Je vous ai rendu la voiture, les clés sont à l’accueil de l’hôtel.',
      _on(12, 17, 30),
      isMine: true,
      isRead: true,
    ),
    ChatMessage('Merci, bonne route !', _on(12, 17, 45)),
    ChatEvent('Location terminée · véhicule rendu', _on(12, 17, 46), kind: ChatEventKind.done),
  ]);
}
