import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/messaging/domain/conversation.dart';
import 'package:wayicar/features/messaging/presentation/conversation_screen.dart';
import 'package:wayicar/features/messaging/presentation/messages_screen.dart';
import 'package:wayicar/features/messaging/presentation/messaging_providers.dart';
import 'package:wayicar/shared/widgets/feedback.dart';

import '../../helpers/pump_app.dart';
import '../bookings/booking_fakes.dart';
import '../bookings/booking_fixtures.dart';
import '../bookings/booking_screen_harness.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;

  setUp(() => harness = BookingHarness());

  void answer(List<Map<String, dynamic>> items) => when(() => harness.repository.list(
        role: any(named: 'role'),
        statuses: any(named: 'statuses'),
        page: any(named: 'page'),
        pageSize: any(named: 'pageSize'),
      )).thenAnswer((_) async => Success(BookingPage.fromJson(bookingPageJson(items))));

  Conversation conversation(String name, {int unread = 0}) => Conversation(
        bookingId: name,
        name: name,
        vehicleTitle: 'Toyota Corolla',
        startAt: DateTime(2026, 10, 24),
        endAt: DateTime(2026, 10, 27),
        status: BookingSummary.fromJson(bookingSummaryJson()).status,
        context: '',
        presence: Presence.online,
        unreadCount: unread,
      );

  group('list', () {
    testWidgets('one conversation per booking, opened by a tap', (tester) async {
      answer([bookingSummaryJson(status: 'CONFIRMED')]);
      await harness.pump(tester, const MessagesScreen(), stubs: [AppRoutes.conversationPattern]);

      expect(find.text('Toyota Corolla · 2 → 4 nov.'), findsOneWidget);
      expect(find.text('Aucun message'), findsOneWidget);
      await tester.tap(find.text('Koffi'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.conversationPattern)), findsOneWidget);
    });

    testWidgets('search and « Non lues » narrow the list', (tester) async {
      harness.extraOverrides = [
        conversationsProvider.overrideWith((ref) async => [conversation('Awa'), conversation('Koffi', unread: 2)]),
      ];
      await harness.pump(tester, const MessagesScreen());

      await tester.tap(find.text('Non lues (1)'));
      await tester.pumpAndSettle();
      expect(find.text('Awa'), findsNothing);
      expect(find.text('Koffi'), findsOneWidget);

      await tester.enterText(find.byType(TextField), 'zzz');
      await tester.pumpAndSettle();
      expect(find.text('Aucune conversation ne correspond.'), findsOneWidget);
    });

    testWidgets('no booking, no conversation', (tester) async {
      answer([]);
      await harness.pump(tester, const MessagesScreen());

      expect(find.text('Vos conversations avec les propriétaires apparaîtront ici.'), findsOneWidget);
    });
  });

  group('conversation', () {
    testWidgets('names the person and the booking; sending is announced as coming', (tester) async {
      harness.showBooking(bookingJson(status: 'CONFIRMED', actions: []));
      await harness.pump(tester, const ConversationScreen(bookingId: bookingId));

      expect(find.text('Koffi'), findsOneWidget);
      expect(find.text('Propriétaire'), findsOneWidget);
      expect(find.text('Confirmée'), findsOneWidget);
      expect(find.textContaining('Restez sur Wayicar'), findsOneWidget);

      await tester.enterText(find.byType(TextField), 'Bonjour');
      await tester.testTextInput.receiveAction(TextInputAction.send);
      await tester.pump();
      expect(find.text(comingSoonMessage), findsOneWidget);
      expect(find.text('Bonjour'), findsOneWidget, reason: 'the text typed is not lost, nor shown as sent');
    });
  });

  test('initials', () {
    expect(conversation('Sènan H.').initials, 'SH');
    expect(conversation('Awa').initials, 'A');
    expect(conversation('').initials, '');
  });
}
