import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/app.dart';
import '../support/control.dart';

void searchAndBookingJourneys(E2eControl control) {
  group('MFC-04', () {
    testWidgets('04A-04F : un conducteur cherche à Cotonou, ouvre une annonce et la met en favori', (tester) async {
      final renter = (await control.marketplace()).renter;
      await launchFreshApp(tester);
      await signIn(tester, renter);

      await tester.fillPlace('Cotonou');
      await tester.tapText('Rechercher');
      await tester.waitFor(find.text('1 véhicule disponible'));
      await tester.tapTextContaining('Toyota Corolla');
      await tester.waitFor(find.text('Bon à savoir'));
      await tester.tapLabel('Ajouter aux favoris');
      await tester.waitForMessage('Ajouté à vos favoris.');
      await tester.goBack();
      await tester.goBack();
      await tester.tapText('Mes favoris');
      await tester.waitFor(find.textContaining('Toyota Corolla'));
    });
  });

  group('MFC-05', () {
    testWidgets('05A : un conducteur vérifié envoie une demande de réservation', (tester) async {
      final renter = (await control.marketplace()).renter;
      await launchFreshApp(tester);
      await signIn(tester, renter);

      await tester.fillPlace('Cotonou');
      await tester.tapText('Rechercher');
      await tester.tapTextContaining('Toyota Corolla');
      await tester.tapText('Demander à réserver');
      await tester.tapText('Choisir');
      await tester.pickPeriod(startInDays: 2, days: 3);
      await tester.tapOn(find.byType(CheckboxListTile), last: true);
      await tester.tapText('Envoyer la demande');

      await tester.waitFor(find.textContaining('Demande envoyée à'));
    });

    testWidgets('05B : le propriétaire accepte la demande reçue', (tester) async {
      final parties = await control.booking('requested');
      await launchFreshApp(tester);
      await signIn(tester, parties.owner);

      await tester.tapText('Réservations');
      await tester.tapTextContaining('Toyota Corolla');
      await tester.tapText('Accepter la demande');
      await tester.tapText('Accepter la demande');

      await tester.waitForMessage('Demande acceptée.');
    });
  });
}
