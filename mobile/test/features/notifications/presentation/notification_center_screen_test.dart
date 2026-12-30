import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/features/notifications/presentation/screens/notification_center_screen.dart';
import 'package:wayicar/features/notifications/presentation/widgets/notification_widgets.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';

import '../../../helpers/pump_app.dart';
import '../../../helpers/small_phone.dart';
import '../notification_fixtures.dart';
import '../notification_harness.dart';

const _longBody =
    'Bonjour Awa, le propriétaire a accepté votre demande WAY-1234 pour Toyota Corolla 2019 automatique '
    'climatisée. Payez 105 000 FCFA avant le 24/10/2026 à 11:30 pour confirmer la réservation, sinon la '
    'demande expirera et le véhicule sera de nouveau proposé aux autres locataires.';

Finder _unreadDots() =>
    find.byWidgetPredicate((widget) => widget is Semantics && widget.properties.label == 'Non lue');

Future<void> _tapChip(WidgetTester tester, String label) async {
  await tester.ensureVisible(find.text(label));
  await tester.pumpAndSettle();
  await tester.tap(find.text(label));
  await tester.pumpAndSettle();
}

void main() {
  late NotificationHarness harness;

  setUp(() {
    harness = NotificationHarness(
      items: [
        notificationJson(
          id: 'n2',
          category: 'SECURITY',
          priority: 'CRITICAL',
          title: 'Mot de passe modifié',
          body: 'Le mot de passe de votre compte Wayicar a été modifié.',
          link: null,
          createdAt: notificationsNow.subtract(const Duration(hours: 3)),
        ),
        notificationJson(),
        notificationJson(
          id: 'n3',
          category: 'PAYMENTS',
          title: 'Versement effectué',
          body: '35 000 FCFA ont été versés sur votre compte MTN.',
          read: true,
          status: 'READ',
          link: const {'type': 'PAYOUT', 'id': 'p1'},
          createdAt: notificationsNow.subtract(const Duration(days: 1)),
        ),
      ],
    );
  });

  testWidgets('lists the notifications with the unread count, the critical alert first', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen());

    expect(find.text('Non lues (2)'), findsOneWidget);
    final titles = tester.widgetList<NotificationTile>(find.byType(NotificationTile)).map((t) => t.notification.title);
    expect(titles, ['Mot de passe modifié', 'Demande acceptée', 'Versement effectué']);
    expect(find.text('Important'), findsOneWidget);
    expect(find.text('Réservations · Il y a 5 min'), findsOneWidget);
    expect(_unreadDots(), findsNWidgets(2));
  });

  testWidgets('opening a notification reads it and leads to its booking', (tester) async {
    final router = await harness.pump(tester, const NotificationCenterScreen());

    await tester.tap(find.text('Demande acceptée'));
    await tester.pumpAndSettle();

    expect(harness.repository.calls, contains('read:n1'));
    expect(find.text(stubFor('/bookings/:id')), findsOneWidget);
    expect(router.state.uri.path, '/bookings/b1');
  });

  testWidgets('a message without a screen stays in the centre', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen());

    await tester.tap(find.text('Mot de passe modifié'));
    await tester.pumpAndSettle();

    expect(harness.repository.calls, contains('read:n2'));
    expect(find.byType(NotificationCenterScreen), findsOneWidget);
    expect(find.text('Non lues (1)'), findsOneWidget);
  });

  testWidgets('an unread critical alert cannot be archived from the menu', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen());

    await tester.tap(find.byTooltip('Actions').first);
    await tester.pumpAndSettle();

    expect(find.text('Marquer comme lue'), findsOneWidget);
    expect(find.text('Archiver'), findsNothing);
    expect(find.text('Supprimer'), findsNothing);
  });

  testWidgets('archives a notification, which leaves the list', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen());

    await tester.tap(find.byTooltip('Actions').at(1));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Archiver'));
    await tester.pumpAndSettle();

    expect(find.text('Demande acceptée'), findsNothing);
    expect(find.text('Non lues (1)'), findsOneWidget);

    await _tapChip(tester, 'Archivées');
    expect(find.text('Demande acceptée'), findsOneWidget);
  });

  testWidgets('deletes after a confirmation', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen());

    await tester.tap(find.byTooltip('Actions').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Supprimer'));
    await tester.pumpAndSettle();
    expect(find.text('Supprimer cette notification ?'), findsOneWidget);
    await tester.tap(find.widgetWithText(DangerButton, 'Supprimer'));
    await tester.pumpAndSettle();

    expect(harness.repository.calls, contains('delete:n3'));
    expect(find.text('Versement effectué'), findsNothing);
  });

  testWidgets('marks everything read', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen());

    await tester.tap(find.text('Tout marquer comme lu'));
    await tester.pumpAndSettle();

    expect(find.text('Non lues'), findsOneWidget);
    expect(find.text('Tout marquer comme lu'), findsNothing);
    expect(_unreadDots(), findsNothing);
  });

  testWidgets('filters by category', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen());

    await _tapChip(tester, 'Paiements');

    expect(find.byType(NotificationTile), findsOneWidget);
    expect(find.text('Versement effectué'), findsOneWidget);
  });

  testWidgets('explains an action refused offline', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen(), online: false);

    await tester.tap(find.byTooltip('Actions').at(1));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Archiver'));
    await tester.pumpAndSettle();

    expect(find.textContaining('nécessite une connexion Internet'), findsOneWidget);
    expect(find.text('Demande acceptée'), findsOneWidget);
  });

  testWidgets('shows the API refusal of an action', (tester) async {
    await harness.pump(tester, const NotificationCenterScreen());
    harness.repository.nextFailure = const AppFailure(code: 'NOTIFICATION_NOT_FOUND', message: 'Notification introuvable.');

    await tester.tap(find.byTooltip('Actions').at(1));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Marquer comme lue'));
    await tester.pumpAndSettle();

    expect(find.text('Notification introuvable.'), findsOneWidget);
  });

  testWidgets('an empty centre says so', (tester) async {
    harness = NotificationHarness();
    await harness.pump(tester, const NotificationCenterScreen());
    expect(find.text('Aucune notification pour le moment.'), findsOneWidget);
  });

  testWidgets('does not overflow on a small phone with large text and long messages', (tester) async {
    harness = NotificationHarness(
      items: [
        notificationJson(body: _longBody, priority: 'CRITICAL', category: 'INSPECTIONS'),
        notificationJson(id: 'n4', title: 'Avenant au contrat WAY-1234 à signer avant le départ du véhicule', body: _longBody),
      ],
    );
    await harness.pump(tester, const NotificationCenterScreen());
    await useSmallPhoneWithLargeText(tester);
    await scrollThrough(tester);
    expect(tester.takeException(), isNull);
  });
}
