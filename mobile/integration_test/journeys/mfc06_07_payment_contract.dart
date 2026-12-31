import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/app.dart';
import '../support/control.dart';

void paymentAndContractJourneys(E2eControl control) {
  group('MFC-06', () {
    testWidgets('06A : le locataire paie par Mobile Money, confirmé par l’opérateur', (tester) async {
      final parties = await control.booking('accepted');
      await launchFreshApp(tester);
      await signIn(tester, parties.renter);

      await tester.tapText('Réservations');
      await tester.tapTextContaining('Toyota Corolla');
      await tester.tapOn(find.textContaining('Payer '), last: true);
      await tester.waitFor(find.text('Moyen de paiement'));
      await tester.tapOn(find.textContaining('Payer '), last: true);
      await tester.waitFor(find.text('Validez sur votre téléphone'));

      await control.confirmPayment(parties.bookingId!);
      await tester.waitFor(find.text('Réservation confirmée'), timeout: const Duration(seconds: 60));
    });
  });

  group('MFC-06B', () {
    testWidgets('06B : recharger son wallet, payer avec, puis retirer le reste', (tester) async {
      final parties = await control.booking('accepted');
      await launchFreshApp(tester);
      await signIn(tester, parties.renter);

      await _openWallet(tester);
      await tester.tapText('Recharger');
      await tester.fill('Montant (FCFA)', '500000');
      await tester.tapOn(find.widgetWithText(FilledButton, 'Recharger'), last: true);
      await tester.waitFor(find.text('Validez sur votre téléphone'));
      await control.confirmTopUp(parties.renter.id);
      await tester.waitFor(find.text('Wallet rechargé'), timeout: const Duration(seconds: 30));
      await tester.tapText('Revenir au wallet');
      await tester.waitFor(find.text('Rechargement'));

      await launchFreshApp(tester);
      await signIn(tester, parties.renter);
      await tester.tapText('Réservations');
      await tester.tapTextContaining('Toyota Corolla');
      await tester.tapOn(find.textContaining('Payer '), last: true);
      await tester.tapText('Mon wallet');
      await tester.tapOn(find.textContaining('Payer '), last: true);
      await tester.waitFor(find.text('Réservation confirmée'), timeout: const Duration(seconds: 60));

      await launchFreshApp(tester);
      await signIn(tester, parties.renter);
      await _openWallet(tester);
      await tester.waitFor(find.text('Paiement d’une réservation'));
      await tester.tapText('Retirer');
      await tester.fill('Montant (FCFA)', '500');
      await tester.tapOn(find.widgetWithText(FilledButton, 'Retirer'), last: true);
      await tester.waitFor(find.text('Retrait en route'));
    });
  });

  group('MFC-06E', () {
    testWidgets('06E : le propriétaire reçoit ses versements sur un compte bancaire', (tester) async {
      final owner = (await control.marketplace()).owner;
      await launchFreshApp(tester);
      await signIn(tester, owner);
      await tester.tapText('Profil');
      await tester.tapText('Moyens de paiement');
      await tester.tapText('Coordonnées de versement');
      await tester.tapText('Virement bancaire');
      await tester.fill('IBAN', 'FR76 3000 6000 0112 3456 7890 189');
      await tester.fill('Nom du titulaire', 'Koffi Mensah');
      await tester.dismissKeyboard();
      await tester.tapText('Recevoir le code de confirmation');
      await tester.tapText('Confirmer');
      await tester.enterOtp(await control.otpFor(owner.phone));
      await tester.tapText('Enregistrer les coordonnées');
      await tester.waitFor(find.text('Compte bancaire'));
    });
  });

  group('MFC-07', () {
    testWidgets('07B : les deux parties signent le contrat avec un code SMS', (tester) async {
      final parties = await control.booking('paid');

      for (final signer in [parties.renter, parties.owner]) {
        await launchFreshApp(tester);
        await signIn(tester, signer);
        await tester.tapText('Réservations');
        await tester.tapTextContaining('Toyota Corolla');
        await tester.tapText('Lire et signer le contrat');
        await tester.tapOn(find.byType(CheckboxListTile));
        await tester.tapText('Recevoir le code par SMS');
        await tester.enterOtp(await control.otpFor(signer.phone));
        await tester.tapText('Signer le contrat');
        await tester.waitFor(_signatureRecorded);
      }
      expect(find.text('Document signé par les deux parties.'), findsOneWidget);
    });
  });
}

Future<void> _openWallet(WidgetTester tester) async {
  await tester.tapText('Profil');
  await tester.tapText('Moyens de paiement');
  await tester.tapText('Mon wallet');
  await tester.waitFor(find.text('Solde disponible'));
}

final _signatureRecorded = find.byWidgetPredicate(
  (widget) =>
      widget is Text &&
      (widget.data == 'Signature enregistrée. Le propriétaire doit encore signer.' ||
          widget.data == 'Document signé par les deux parties.'),
);
