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
      await tester.waitFor(find.text('Opérateur Mobile Money'));
      await tester.tapOn(find.textContaining('Payer '), last: true);
      await tester.waitFor(find.text('Paiement en attente de confirmation sur votre téléphone'));

      await control.confirmPayment(parties.bookingId!);
      await tester.waitFor(find.text('Réservation confirmée'), timeout: const Duration(seconds: 60));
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

final _signatureRecorded = find.byWidgetPredicate(
  (widget) =>
      widget is Text &&
      (widget.data == 'Signature enregistrée. Le propriétaire doit encore signer.' ||
          widget.data == 'Document signé par les deux parties.'),
);
