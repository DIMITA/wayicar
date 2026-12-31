import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';

import '../support/app.dart';
import '../support/control.dart';

/// Owner tools, companies, plain-words search and personal data.
void toolsJourneys(E2eControl control) {
  group('MFC-12', () {
    testWidgets('12E : le code promo du propriétaire baisse le prix du conducteur', (tester) async {
      final parties = await control.marketplace();
      await launchFreshApp(tester);
      await signIn(tester, parties.owner);
      await tester.tapText('Profil');
      await tester.tapText('Outils du propriétaire');
      await tester.tapText('Codes promo');
      await tester.tapText('Créer un code');
      await tester.fill('Code', 'ETE10');
      await tester.fill('Réduction (%)', '10');
      await tester.tapText('Créer le code');
      await tester.waitFor(find.text('Arrêter ce code'));

      await launchFreshApp(tester);
      await signIn(tester, parties.renter);
      await tester.fillPlace('Cotonou');
      await tester.tapText('Rechercher');
      await tester.tapTextContaining('Toyota Corolla');
      await tester.tapText('Demander à réserver');
      await tester.tapText('Choisir');
      await tester.pickPeriod(startInDays: 2, days: 3);
      await tester.reveal(find.text('Appliquer le code'));
      await tester.fill('Votre code', 'ETE10');
      await tester.tapText('Appliquer le code');
      await tester.waitFor(find.text('ETE10 est appliqué à votre prix.'));
      await tester.tapOn(find.byType(CheckboxListTile), last: true);
      await tester.tapText('Envoyer la demande');
      await tester.waitFor(find.textContaining('Demande envoyée à'));
    });

    testWidgets('12K : un message vocal enregistré au micro s’envoie et s’écoute', (tester) async {
      final parties = await control.booking('confirmed');
      await launchFreshApp(tester);
      await signIn(tester, parties.renter);
      await tester.tapText('Messages');
      await tester.tapTextContaining('Toyota Corolla');
      await tester.tapOn(find.byTooltip('Message vocal'));
      await tester.waitFor(find.textContaining('Enregistrement · 0:03'));
      await tester.tap(find.byTooltip('Envoyer le message vocal'));
      await tester.waitFor(find.byTooltip('Écouter le message vocal'));
      await tester.tap(find.byTooltip('Écouter le message vocal'));
      await tester.waitFor(find.byTooltip('Arrêter'));
      await tester.waitFor(find.byTooltip('Écouter le message vocal'));
      expect(find.text('Ce message vocal ne peut pas être écouté.'), findsNothing);
      // AVAudioRecorder never returns on a simulator whose Mac withholds its microphone: check on a real iPhone.
    }, skip: Platform.isIOS);

    testWidgets('12I : noter le coût d’une intervention', (tester) async {
      final owner = (await control.marketplace()).owner;
      await launchFreshApp(tester);
      await signIn(tester, owner);
      await tester.tapText('Véhicules');
      await tester.tapTextContaining('Toyota Corolla');
      await tester.tapText('Maintenances et incidents');
      await tester.tapText('Déclarer une intervention');
      await tester.choose('Type', 'Panne');
      await tester.pickProposed('Début');
      await tester.tapOn(find.byType(CheckboxListTile));
      await tester.tapText('Déclarer');
      await tester.tapText('Noter les coûts');
      await tester.fill('Coût (FCFA)', '45000');
      await tester.tapText('Enregistrer les coûts');
      await tester.waitFor(find.textContaining('45'));
    });

    testWidgets('12I : planifier un entretien, créer le lien du calendrier, dupliquer', (tester) async {
      final owner = (await control.marketplace()).owner;
      await launchFreshApp(tester);
      await signIn(tester, owner);
      await tester.tapText('Véhicules');
      await tester.tapTextContaining('Toyota Corolla');

      await tester.tapText('Entretiens planifiés');
      await tester.tapText('Planifier un entretien');
      await tester.fill('Entretien', 'Vidange');
      await tester.fill('Tous les combien de mois ?', '6');
      await tester.tapText('Planifier');
      await tester.waitFor(find.text('Entretien fait'));
      await tester.goBack();

      await tester.tapText('Lien du calendrier');
      await tester.tapText('Créer le lien');
      await tester.waitFor(find.text('Copier le lien'));
      await tester.goBack();

      await tester.tapText('Dupliquer l’annonce');
      await tester.fill('Immatriculation du nouveau véhicule', 'CD 5678 RB');
      await tester.tapText('Créer la copie');
      await tester.waitFor(find.textContaining('Brouillon'));
    });
  });

  group('MFC-15', () {
    testWidgets('15 : une phrase devient une recherche', (tester) async {
      final renter = (await control.marketplace()).renter;
      await launchFreshApp(tester);
      await signIn(tester, renter);
      await tester.tapText('Véhicules pour vous');
      await tester.fill('Que cherchez-vous ?', 'berline à Cotonou');
      await tester.tapText('Rechercher');
      await tester.waitFor(find.textContaining('Toyota Corolla'));
    });
  });

  group('MFC-16', () {
    testWidgets('16 : créer un compte entreprise', (tester) async {
      final renter = (await control.marketplace()).renter;
      await launchFreshApp(tester);
      await signIn(tester, renter);
      await tester.tapText('Profil');
      await tester.tapText('Comptes entreprise');
      await tester.tapText('Créer un compte entreprise');
      await tester.fill('Nom de l’entreprise', 'Atlantique Conseil');
      await tester.fill('Numéro RCCM', 'RB/COT/22 B 1234');
      await tester.fill('Adresse', 'Boulevard de la Marina, Cotonou');
      await tester.fill('E-mail de facturation', 'compta@exemple.test');
      await tester.tapText('Envoyer pour validation');
      await tester.waitFor(find.text('Atlantique Conseil'));
    });

    testWidgets('16 : télécharger ses données, puis supprimer son compte', (tester) async {
      final driver = await control.driver();
      await launchFreshApp(tester);
      await signIn(tester, driver);
      await tester.tapText('Profil');
      await tester.tapText('Paramètres');
      await tester.tapText('Télécharger mes données');
      await tester.fill('Mot de passe', driver.password);
      await tester.tapText('Télécharger');
      await tester.waitFor(find.textContaining('.json'));
      await tester.goBack();
      await tester.tapText('Supprimer mon compte');
      await tester.fill('Mot de passe', driver.password);
      await tester.tapOn(find.byType(DangerButton));
      await tester.tapText('Supprimer définitivement');
      await tester.waitUntilGone(find.text('Supprimer mon compte'));
    });
  });
}
