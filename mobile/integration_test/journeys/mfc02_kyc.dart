import 'package:flutter_test/flutter_test.dart';

import '../support/app.dart';
import '../support/control.dart';

void kycJourneys(E2eControl control) {
  group('MFC-02', () {
    testWidgets('02A-02G : un conducteur transmet son dossier, puis le voit validé', (tester) async {
      final driver = await control.driver();
      await launchFreshApp(tester);
      await signIn(tester, driver);

      await tester.tapText('Profil');
      await tester.tapText('Vérification d’identité');
      await tester.tapText('Ajouter ma pièce d’identité');

      await tester.tapText('Carte nationale d’identité');
      await tester.tapText('Continuer');
      await _photographAllSides(tester);
      await tester.tapText('Continuer');
      await tester.fill('Numéro du document', 'BJ1234567');
      await tester.choose('Pays de délivrance', 'Bénin');
      await tester.pickProposed('Date de naissance');
      await tester.pickProposed('Date d’expiration');
      await tester.tapText('Envoyer ce document');
      await tester.waitForMessage('Pièce d’identité envoyée.');

      await tester.tapText('Ajouter mon permis');
      await _photographAllSides(tester);
      await tester.tapText('Continuer');
      await tester.fill('Numéro du permis', 'P-2019-44871');
      await tester.choose('Pays de délivrance', 'Bénin');
      await tester.pickProposed('Date de délivrance');
      await tester.pickProposed('Date d’expiration');
      await tester.tapText('B');
      await tester.tapText('Envoyer ce document');
      await tester.waitForMessage('Permis de conduire envoyé.');

      await tester.tapText('Ajouter mon selfie');
      await tester.tapText('Prendre mon selfie');
      await tester.tapText('Envoyer mon selfie');
      await tester.waitForMessage('Selfie envoyé.');

      await tester.tapText('Vérifier et transmettre');
      await tester.tapText('Transmettre mon dossier');
      await tester.waitFor(find.text('Dossier en cours d’examen'));

      await control.approveKyc(driver.id);
      await tester.goBack();
      await tester.tapText('Vérification d’identité');
      await tester.waitFor(find.text('Identité vérifiée'));
    });
  });
}

Future<void> _photographAllSides(WidgetTester tester) async {
  await tester.waitFor(find.text('Photographiez votre document'));
  while (find.text('Prendre la photo').evaluate().isNotEmpty) {
    await tester.tapOn(find.text('Prendre la photo'));
    await tester.settle();
  }
}
