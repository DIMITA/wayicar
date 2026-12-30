import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:wayicar/shared/widgets/app_text_field.dart';
import 'package:wayicar/shared/widgets/phone_field.dart';

import '../support/app.dart';
import '../support/control.dart';

void authenticationJourneys(E2eControl control) {
  group('MFC-01', () {
    testWidgets('01A : un visiteur crée son compte par SMS et arrive connecté', (tester) async {
      await launchFreshApp(tester);

      await tester.tapText('Commencer');
      await tester.fillOnly('0197123456');
      await tester.tapText('Recevoir le code par SMS');
      await tester.enterOtp(await control.otpFor('+2290197123456'));

      await tester.fill('Adresse e-mail', 'awa.kone@exemple.com');
      await tester.tapText('Continuer');
      await tester.fill('Mot de passe', 'soleil levant sur Cotonou');
      await tester.fill('Confirmation du mot de passe', 'soleil levant sur Cotonou');
      await tester.tapText('Continuer');
      await tester.fill('Prénom', 'Awa');
      await tester.fill('Nom', 'Koné');
      await tester.tapText('Continuer');

      await tester.waitFor(find.text('Conditions d’utilisation'));
      await tester.tapOn(find.byType(Checkbox));
      await tester.tapText('Accepter et continuer');
      await tester.tapText('Conducteur');
      await tester.tapText('Créer mon compte');

      await tester.waitFor(find.text('Votre compte est créé'));
    });

    testWidgets('le clavier de l’appareil s’ouvre quand on touche un champ texte', (tester) async {
      await launchFreshApp(tester);
      await tester.tapText('J’ai déjà un compte');

      await _tapLikeAFinger(tester, control, find.descendant(
        of: find.widgetWithText(AppTextField, 'Téléphone ou e-mail'),
        matching: find.byType(TextField),
      ));

      await _expectKeyboardShown(tester);
    });

    testWidgets('le clavier de l’appareil s’ouvre sur le champ téléphone de l’inscription', (tester) async {
      await launchFreshApp(tester);
      await tester.tapText('Commencer');

      await _tapLikeAFinger(tester, control, find.descendant(of: find.byType(PhoneField), matching: find.byType(TextField)));

      await _expectKeyboardShown(tester);
    });

    testWidgets('le clavier de l’appareil s’ouvre sur le champ téléphone de la connexion par SMS', (tester) async {
      await launchFreshApp(tester);
      await tester.tapText('J’ai déjà un compte');
      await tester.tapText('Recevoir un code par SMS');

      await _tapLikeAFinger(tester, control, find.descendant(of: find.byType(PhoneField), matching: find.byType(TextField)));

      await _expectKeyboardShown(tester);
    });

    testWidgets('01B : un membre se connecte par mot de passe puis se déconnecte', (tester) async {
      final member = await control.admin();
      await launchFreshApp(tester);

      await signIn(tester, member);
      await signOut(tester);
    });

    testWidgets('01B : un membre se connecte par code SMS', (tester) async {
      final member = await control.admin();
      await launchFreshApp(tester);

      await tester.tapText('J’ai déjà un compte');
      await tester.tapText('Recevoir un code par SMS');
      await tester.fillOnly(member.localPhone);
      await tester.tapText('Recevoir le code par SMS');
      await tester.enterOtp(await control.otpFor(member.phone));

      await tester.waitFor(find.text('Où allez-vous ?'));
    });
  });
}

/// On Android, a tap from the system touchscreen: it goes through the input
/// method and stylus handwriting, which a tap simulated inside Flutter skips.
/// The iOS simulator offers no such injection: the Flutter tap is used.
Future<void> _tapLikeAFinger(WidgetTester tester, E2eControl control, Finder field) async {
  await tester.reveal(field);
  if (!Platform.isAndroid) return tester.tapOn(field);
  final center = tester.getCenter(field.first);
  final ratio = tester.view.devicePixelRatio;
  await control.androidTap(center.dx * ratio, center.dy * ratio);
  await tester.settle();
}

/// The real on-screen keyboard (integration tests do not fake it) pushes the
/// view up: its height shows in the view insets.
Future<void> _expectKeyboardShown(WidgetTester tester) async {
  final view = tester.binding.platformDispatcher.views.first;
  final end = DateTime.now().add(const Duration(seconds: 10));
  while (view.viewInsets.bottom == 0 && DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 200));
  }
  expect(view.viewInsets.bottom, greaterThan(0), reason: 'Le clavier de l’appareil ne s’est pas ouvert');
  await tester.dismissKeyboard();
}
