import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/features/notifications/presentation/screens/notification_preferences_screen.dart';

import '../../../helpers/small_phone.dart';
import '../notification_fixtures.dart';
import '../notification_harness.dart';

void main() {
  late NotificationHarness harness;

  setUp(() => harness = NotificationHarness());

  Finder switchFor(String label) => find.widgetWithText(SwitchListTile, label);

  bool valueOf(WidgetTester tester, String label) => tester.widget<SwitchListTile>(switchFor(label)).value;

  Future<void> reveal(WidgetTester tester, Finder finder) async {
    await tester.scrollUntilVisible(finder, 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
  }

  testWidgets('shows the channels, the categories and the mandatory ones locked', (tester) async {
    await harness.pump(tester, const NotificationPreferencesScreen());

    expect(valueOf(tester, 'SMS'), isTrue);
    await reveal(tester, switchFor('Paiements'));
    final payments = tester.widget<SwitchListTile>(switchFor('Paiements'));
    expect(payments.value, isTrue);
    expect(payments.onChanged, isNull);
    expect(find.text('Obligatoire'), findsNWidgets(3));
    await reveal(tester, switchFor('Offres et nouveautés'));
    expect(valueOf(tester, 'Offres et nouveautés'), isFalse);
  });

  testWidgets('switches a channel off with the version on screen', (tester) async {
    await harness.pump(tester, const NotificationPreferencesScreen());

    await tester.tap(switchFor('SMS'));
    await tester.pumpAndSettle();

    expect(harness.repository.preferenceChanges.single, {
      'version': 0,
      'channels': {'SMS': false},
    });
    expect(valueOf(tester, 'SMS'), isFalse);
  });

  testWidgets('switches a category off', (tester) async {
    await harness.pump(tester, const NotificationPreferencesScreen());

    await reveal(tester, switchFor('Annonces'));
    await tester.tap(switchFor('Annonces'));
    await tester.pumpAndSettle();

    expect(harness.repository.preferenceChanges.single['categories'], {'VEHICLES': false});
    expect(valueOf(tester, 'Annonces'), isFalse);
  });

  testWidgets('turns the quiet hours on, from 22:00 to 07:00', (tester) async {
    await harness.pump(tester, const NotificationPreferencesScreen());

    await reveal(tester, switchFor('Ne pas déranger'));
    await tester.tap(switchFor('Ne pas déranger'));
    await tester.pumpAndSettle();

    expect(harness.repository.preferenceChanges.single['quietHours'], {'start': '22:00', 'end': '07:00'});
    expect(find.text('De 22:00 à 07:00'), findsOneWidget);
    expect(find.text('Début'), findsOneWidget);
  });

  testWidgets('reloads after a change made on another device', (tester) async {
    await harness.pump(tester, const NotificationPreferencesScreen());
    harness.repository.nextFailure = const AppFailure(
      code: 'PREFERENCES_VERSION_CHANGED',
      message: 'Vos préférences ont été modifiées sur un autre appareil. Rechargez-les avant de les changer.',
    );
    harness.repository.preferencesJson = preferencesJson(
      channels: const {'PUSH': false, 'EMAIL': true, 'SMS': true},
      version: 2,
      status: 'CUSTOM',
    );

    await tester.tap(switchFor('SMS'));
    await tester.pumpAndSettle();

    expect(find.textContaining('modifiées sur un autre appareil'), findsOneWidget);
    expect(valueOf(tester, 'Notifications push'), isFalse);
    expect(valueOf(tester, 'SMS'), isTrue);
  });

  testWidgets('waits for the network instead of saving offline', (tester) async {
    await harness.pump(tester, const NotificationPreferencesScreen(), online: false);

    expect(find.textContaining('Vous êtes hors ligne'), findsOneWidget);
    expect(tester.widget<SwitchListTile>(switchFor('SMS')).onChanged, isNull);
    expect(harness.repository.preferenceChanges, isEmpty);
  });

  testWidgets('resets to the defaults after a confirmation', (tester) async {
    harness.repository.preferencesJson = preferencesJson(
      channels: const {'PUSH': true, 'EMAIL': true, 'SMS': false},
      status: 'CUSTOM',
      version: 1,
    );
    await harness.pump(tester, const NotificationPreferencesScreen());

    await reveal(tester, find.text('Rétablir les préférences par défaut'));
    await tester.tap(find.text('Rétablir les préférences par défaut'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Rétablir'));
    await tester.pumpAndSettle();

    expect(harness.repository.calls, contains('resetPreferences'));
    await tester.scrollUntilVisible(switchFor('SMS'), -200, scrollable: find.byType(Scrollable).first);
    expect(valueOf(tester, 'SMS'), isTrue);
  });

  testWidgets('does not overflow on a small phone with large text', (tester) async {
    harness.repository.preferencesJson = preferencesJson(quietHours: const {'start': '22:00', 'end': '07:00'});
    await harness.pump(tester, const NotificationPreferencesScreen());
    await useSmallPhoneWithLargeText(tester);
    await scrollThrough(tester);
    expect(tester.takeException(), isNull);
  });
}
