import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:wayicar/features/notifications/presentation/widgets/notification_widgets.dart';

import '../support/app.dart';
import '../support/control.dart';

void handoverAndAfterJourneys(E2eControl control) {
  group('MFC-08', () {
    testWidgets('08A : propriétaire puis locataire valident l’état des lieux de départ', (tester) async {
      final parties = await control.booking('confirmed');
      await launchFreshApp(tester);

      await signIn(tester, parties.owner);
      await _openBooking(tester);
      await tester.tapText('Faire l’état des lieux de départ');
      await _photographZones(tester);
      await tester.fill('Kilométrage', '48210');
      await tester.dismissKeyboard();
      await tester.tapLabel('Carburant : Plein');
      await tester.tapText('Valider et remettre le véhicule');
      await tester.waitFor(find.textContaining('doit le valider à son tour'));

      await launchFreshApp(tester);
      await signIn(tester, parties.renter);
      await _openBooking(tester);
      await tester.tapText('Faire l’état des lieux de départ');
      await tester.tapText('Valider et prendre le véhicule');
      await tester.waitFor(find.text('État des lieux validé : la location commence.'));
    });
  });

  group('MFC-09', () {
    testWidgets(
      '09C : le téléphone obtient un jeton FCM et l’enregistre à la connexion',
      (tester) async {
        final driver = await control.driver();
        await launchFreshApp(tester);

        await signIn(tester, driver);

        var devices = <Map<String, dynamic>>[];
        final end = DateTime.now().add(const Duration(seconds: 60));
        while (devices.isEmpty && DateTime.now().isBefore(end)) {
          await tester.pump(const Duration(seconds: 1));
          devices = await control.pushDevices(driver.id);
        }
        expect(devices, [
          {'platform': 'ANDROID', 'token': isA<String>().having((t) => t.length, 'length', greaterThan(100))},
        ]);
      },
      // Xcode 15.2 : le simulateur iOS ne reçoit pas de jeton APNs, donc pas de jeton FCM.
      skip: Platform.isIOS,
    );

    testWidgets('09D : le propriétaire lit la notification de la demande reçue', (tester) async {
      final parties = await control.booking('requested');
      await launchFreshApp(tester);
      await signIn(tester, parties.owner);

      await tester.tapOn(find.byType(NotificationBell));
      await tester.waitFor(find.text('Notifications'));
      await tester.tapOn(find.textContaining('Toyota Corolla'));
      await tester.waitFor(find.text('Accepter la demande'));
    });
  });

  group('MFC-10', () {
    testWidgets('10A : le locataire note la location terminée', (tester) async {
      final parties = await control.booking('returned');
      await launchFreshApp(tester);
      await signIn(tester, parties.renter);

      await _openBooking(tester, status: 'Terminées');
      await tester.tapText('Avis sur la location');
      await tester.tapLabel('Note globale : 5 sur 5');
      await tester.fill('Votre commentaire', 'Véhicule propre et conforme, remise rapide à Fidjrossè.');
      await tester.tapText('Publier mon avis');

      await tester.waitForMessage('Merci ! Votre avis est envoyé.');
    });
  });

  group('MFC-11', () {
    testWidgets('11A-11B : le locataire ouvre un litige puis ajoute une photo', (tester) async {
      final parties = await control.booking('returned');
      await launchFreshApp(tester);
      await signIn(tester, parties.renter);

      await _openBooking(tester, status: 'Terminées');
      await tester.tapText('Signaler un problème');
      await tester.tapText('Véhicule non conforme à l’annonce');
      await tester.fill('Description', 'La climatisation annoncée ne fonctionnait pas pendant les trois jours.');
      await tester.tapText('Signaler le problème');
      await tester.tapText('Signaler');
      await tester.waitForMessage('Litige ouvert. Ajoutez vos photos et pièces depuis le dossier.');

      await tester.tapOn(find.textContaining('le litige'), last: true);
      await tester.tapText('Véhicule non conforme à l’annonce');
      await tester.tapText('Ajouter une pièce');
      await tester.tapText('Photo');
      await tester.tapText('Prendre une photo');
      await tester.waitFor(find.byType(Image));
    });
  });
}

Future<void> _openBooking(WidgetTester tester, {String? status}) async {
  await tester.tapText('Réservations');
  if (status != null) await tester.tapText(status);
  await tester.tapTextContaining('Toyota Corolla');
  await tester.waitFor(find.text('Réservation'));
  await tester.settle();
}

/// Takes every photo the server requires, zone by zone. Each shot first
/// waits for the GPS position (8 s at most), then for its upload; the
/// « Il manque » note follows the server, a little later.
Future<void> _photographZones(WidgetTester tester) async {
  await tester.waitFor(find.text('Photos du véhicule'));
  final missing = find.bySemanticsLabel(RegExp(r'^Photographier : '));
  final photosStillMissing = find.textContaining(RegExp(r'^Il manque : .*photo'));
  final end = DateTime.now().add(const Duration(minutes: 5));
  while (photosStillMissing.evaluate().isNotEmpty) {
    if (DateTime.now().isAfter(end)) throw TestFailure('Photos jamais toutes prises : ${tester.visibleTexts()}');
    await tester.scrollToTop();
    if (missing.evaluate().isEmpty) {
      await tester.pump(const Duration(milliseconds: 500));
      continue;
    }
    final before = missing.evaluate().length;
    await tester.tap(missing.first);
    final shot = DateTime.now().add(const Duration(seconds: 30));
    while (missing.evaluate().length >= before && DateTime.now().isBefore(shot)) {
      await tester.pump(const Duration(milliseconds: 250));
    }
    await tester.waitUntilGone(find.textContaining('Envoi de'), timeout: const Duration(seconds: 90));
  }
}
