import 'package:flutter_test/flutter_test.dart';

import '../support/app.dart';
import '../support/control.dart';

void vehicleJourneys(E2eControl control) {
  group('MFC-03', () {
    testWidgets('03A-03G : un propriétaire vérifié crée son annonce et la soumet', (tester) async {
      final owner = (await control.marketplace()).owner;
      await launchFreshApp(tester);
      await signIn(tester, owner);

      await tester.tapText('Véhicules');
      await tester.tapText('Ajouter un véhicule');

      await tester.fill('Marque', 'Toyota');
      await tester.fill('Modèle', 'Corolla');
      await tester.fill('Année', '2019');
      await tester.fill('Immatriculation', 'AB 4321 RB');
      await tester.tapText('Continuer');

      await tester.tapText('Berline');
      await tester.tapText('Essence');
      await tester.tapText('Manuelle');
      await tester.fill('Places', '5');
      await tester.fill('Portes', '4');
      await tester.fill('Couleur', 'Gris');
      await tester.fill('Kilométrage', '85000');
      await tester.fill(
        'Description',
        'Berline économique et climatisée, entretenue chez le concessionnaire. Idéale pour la ville et les trajets vers Porto-Novo.',
      );
      await tester.tapText('Continuer');

      await tester.tapText('Continuer');

      await tester.choose('Pays', 'Bénin');
      await tester.fill('Ville', 'Cotonou');
      await tester.fill('Quartier', 'Fidjrossè');
      await tester.fill('Adresse précise', 'Rue de la plage, portail bleu');
      await tester.tapText('Saisir les coordonnées');
      await tester.fill('Latitude', '6.3654');
      await tester.fill('Longitude', '2.4183');
      await tester.pickTime('Remise à partir de', hour: 8);
      await tester.pickTime('Jusqu’à', hour: 19);
      await tester.tapText('Continuer');

      await tester.fill('Prix par jour', '35000');
      await tester.fill('Caution', '100000');
      await tester.tapText('Continuer');

      await tester.tapText('Ajouter d’autres photos');
      await tester.tapText('Choisir dans la galerie');
      // Six photos compressed then sent one by one: slow on an emulator. A
      // photo is a tile of the grid once the server has it.
      await tester.waitForCount(find.byTooltip('Actions sur la photo'), 6, timeout: const Duration(minutes: 3));
      await tester.tapText('Continuer');

      await _addDocument(tester, 'Carte grise', holder: 'Koné Awa');
      await _addDocument(tester, 'Attestation d’assurance', expires: true);
      await tester.tapText('Continuer');

      await tester.tapText('Soumettre à validation');
      await tester.waitForMessage('Votre annonce est envoyée à l’équipe Wayicar pour validation.');
    });
  });
}

Future<void> _addDocument(WidgetTester tester, String document, {String? holder, bool expires = false}) async {
  await tester.tapInRow(document, 'Ajouter');
  await tester.waitFor(find.text('Photographiez le document'));
  await tester.tapOn(find.text('Prendre la photo'));
  if (holder != null) await tester.fill('Nom du titulaire', holder);
  if (expires) await tester.pickProposed('Date d’expiration');
  await tester.tapText('Envoyer le document');
  await tester.waitForMessage('Document envoyé. L’équipe Wayicar le vérifie.');
}
