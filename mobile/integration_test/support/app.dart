import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce_flutter/hive_ce_flutter.dart';
import 'package:path_provider/path_provider.dart';
import 'package:wayicar/main.dart' as app;
import 'package:wayicar/features/search/presentation/screens/explore_screen.dart';
import 'package:wayicar/shared/widgets/app_text_field.dart';
import 'package:wayicar/shared/widgets/labelled_field.dart';
import 'package:wayicar/shared/widgets/otp_input.dart';

import 'control.dart';
import 'fake_camera.dart';

/// Starts the real app, as installed, with no session nor offline copy left
/// by a previous test. Only the OS camera is replaced (see [FakeCamera]).
Future<void> launchFreshApp(WidgetTester tester) async {
  // Unmounts the previous test's app before its storage goes away.
  await tester.pumpWidget(const SizedBox.shrink());
  FakeCamera.install();
  await const FlutterSecureStorage().deleteAll();
  await Hive.close();
  Hive.init((await getApplicationSupportDirectory()).path);
  await Hive.deleteFromDisk();
  await app.main();
  await tester.settle();
}

/// Signs in through the login screen, as the user would.
Future<void> signIn(WidgetTester tester, E2eAccount account) async {
  await tester.tapText('J’ai déjà un compte');
  await tester.fill('Téléphone ou e-mail', account.localPhone);
  await tester.fill('Mot de passe', account.password);
  await tester.tapText('Se connecter');
  await tester.waitFor(find.text('Où allez-vous ?'));
}

/// Signs out from the profile, to hand the device to the other party.
Future<void> signOut(WidgetTester tester) async {
  await tester.tapText('Profil');
  await tester.tapText('Se déconnecter');
  await tester.tapText('Se déconnecter');
  await tester.waitFor(find.text('Commencer'));
}

/// Steps of a journey, written as a user would describe them.
extension Journey on WidgetTester {
  /// Like pumpAndSettle, but gives up quietly: countdowns and payment
  /// spinners never settle.
  Future<void> settle({Duration max = const Duration(seconds: 3)}) async {
    final end = DateTime.now().add(max);
    do {
      await pump(const Duration(milliseconds: 100));
    } while (binding.hasScheduledFrame && DateTime.now().isBefore(end));
  }

  Future<void> tapText(String text) => tapOn(find.text(text), last: true);

  Future<void> tapTextContaining(String text) => tapOn(find.textContaining(text));

  Future<void> tapLabel(String semanticsLabel) => tapOn(find.bySemanticsLabel(semanticsLabel));

  /// Taps [button] in the smallest block that also shows [rowText], for
  /// lists whose rows share the same button label.
  Future<void> tapInRow(String rowText, String button) async {
    await reveal(find.text(rowText));
    final rows = find.ancestor(of: find.text(rowText).first, matching: find.byWidgetPredicate((_) => true));
    for (final row in rows.evaluate()) {
      final inRow = find.descendant(of: find.byElementPredicate((e) => e == row), matching: find.text(button));
      if (inRow.evaluate().isNotEmpty) return tapOn(inRow.first);
    }
    throw TestFailure('« $button » introuvable près de « $rowText »');
  }

  /// Waits for [target], scrolls it to the middle of its list, then taps it.
  Future<void> tapOn(Finder target, {bool last = false}) async {
    await reveal(target);
    final one = last ? target.last : target.first;
    await Scrollable.ensureVisible(element(one), alignment: 0.5);
    await settle();
    await tap(one);
    await settle();
  }

  /// Waits for [target] to be built: loaded from the network, or further
  /// down a lazy list, which is then scrolled.
  Future<void> reveal(Finder target, {Duration timeout = const Duration(seconds: 15)}) async {
    final end = DateTime.now().add(timeout);
    while (DateTime.now().isBefore(end)) {
      await pump(const Duration(milliseconds: 250));
      if (target.evaluate().isNotEmpty) return;
      await _scrollMainList();
    }
    throw TestFailure('Introuvable après ${timeout.inSeconds} s : $target\nÀ l’écran : ${visibleTexts()}');
  }

  Future<void> scrollToTop() async {
    _mainList()?.jumpTo(0);
    await settle();
  }

  /// The tallest vertical list on screen.
  ScrollPosition? _mainList() {
    final lists = find
        .byWidgetPredicate((w) => w is Scrollable && w.axisDirection == AxisDirection.down)
        .evaluate()
        .whereType<StatefulElement>()
        .toList();
    if (lists.isEmpty) return null;
    final main = lists.reduce((a, b) => (a.size?.height ?? 0) >= (b.size?.height ?? 0) ? a : b);
    return (main.state as ScrollableState).position;
  }

  Future<void> _scrollMainList() async {
    final position = _mainList();
    if (position == null || position.pixels >= position.maxScrollExtent) return;
    position.jumpTo((position.pixels + 300).clamp(0, position.maxScrollExtent));
    await pump();
  }

  Future<void> fill(String label, String value) async {
    final field = find.descendant(
      of: find.widgetWithText(LabelledField, label),
      matching: find.byType(TextField),
    );
    await reveal(field);
    await Scrollable.ensureVisible(element(field.first), alignment: 0.5);
    await enterText(field.first, value);
    await pump();
  }

  /// Types the city in the search card of Explorer.
  Future<void> fillPlace(String city) async {
    final field = find.descendant(of: find.byType(ExploreScreen), matching: find.byType(TextField));
    await reveal(field);
    await enterText(field, city);
    await dismissKeyboard();
    await settle();
  }

  /// Opens the picker of a read-only date or time field and keeps the value
  /// it proposes (for dates, the field's latest allowed date).
  Future<void> pickProposed(String label) async {
    await tapOn(find.descendant(of: find.widgetWithText(AppTextField, label), matching: find.byType(TextField)));
    await tapText('Valider');
  }

  /// Chooses [option] in the dropdown placed under [label].
  Future<void> choose(String label, String option) async {
    await reveal(find.text(label));
    final column = find.ancestor(of: find.text(label).first, matching: find.byType(Column)).first;
    await tapOn(find.descendant(of: column, matching: find.byWidgetPredicate((w) => w is DropdownButtonFormField)));
    await tap(find.text(option).last);
    await settle();
  }

  /// Fills the French date-range dialog in input mode, then keeps the
  /// proposed pick-up and return times.
  Future<void> pickPeriod({required int startInDays, required int days}) async {
    final start = DateTime.now().add(Duration(days: startInDays));
    final end = start.add(Duration(days: days));
    await waitFor(find.text('Choisissez vos dates'));
    await tap(find.byIcon(Icons.edit_outlined).last);
    await settle();
    await enterText(find.widgetWithText(TextField, 'Début'), _frenchDate(start));
    await enterText(find.widgetWithText(TextField, 'Fin'), _frenchDate(end));
    await tapText('OK');
    await tapText('Valider');
    await tapText('Valider');
  }

  Future<void> fillOnly(String value) async {
    await enterText(find.byType(TextField).first, value);
    await pump();
  }

  Future<void> enterOtp(String code) async {
    final field = find.descendant(of: find.byType(OtpInput), matching: find.byType(TextField));
    await reveal(field);
    await enterText(field, code);
    await settle();
  }

  /// Closes the keyboard, which commits fields saved on focus loss.
  Future<void> dismissKeyboard() async {
    FocusManager.instance.primaryFocus?.unfocus();
    await settle();
  }

  /// Waits for a snackbar message, then closes it so it does not cover the
  /// buttons pinned at the bottom of the screen.
  Future<void> waitForMessage(String message) async {
    await waitFor(find.text(message));
    state<ScaffoldMessengerState>(find.byType(ScaffoldMessenger).first).clearSnackBars();
    await settle();
  }

  /// Sets a time field through the picker's keyboard mode. The picker
  /// proposes 08:00: the hour field is the one showing « 08 ».
  Future<void> pickTime(String label, {required int hour}) async {
    await tapOn(find.descendant(of: find.widgetWithText(AppTextField, label), matching: find.byType(TextField)));
    await tap(find.byIcon(Icons.keyboard_outlined));
    await settle();
    await enterText(find.byWidgetPredicate((w) => w is TextField && w.controller?.text == '08'), hour.toString().padLeft(2, '0'));
    await tapText('Valider');
    final shown = '${hour.toString().padLeft(2, '0')}:00';
    final field = find.descendant(of: find.widgetWithText(AppTextField, label), matching: find.byType(TextField));
    final text = widget<TextField>(field).controller?.text;
    if (text != shown) throw TestFailure('« $label » affiche « $text » au lieu de « $shown » : ${visibleTexts()}');
  }

  /// The system back gesture or button.
  Future<void> goBack() async {
    await binding.handlePopRoute();
    await settle();
  }

  Future<void> waitUntilGone(Finder finder, {Duration timeout = const Duration(seconds: 30)}) async {
    final end = DateTime.now().add(timeout);
    await pump(const Duration(milliseconds: 500));
    while (finder.evaluate().isNotEmpty) {
      if (DateTime.now().isAfter(end)) throw TestFailure('Toujours affiché après ${timeout.inSeconds} s : $finder\nÀ l’écran : ${visibleTexts()}');
      await pump(const Duration(milliseconds: 250));
    }
  }

  /// Waits for a screen that depends on the network.
  Future<void> waitFor(Finder finder, {Duration timeout = const Duration(seconds: 30)}) async {
    final end = DateTime.now().add(timeout);
    while (DateTime.now().isBefore(end)) {
      await pump(const Duration(milliseconds: 250));
      if (finder.evaluate().isNotEmpty) return;
    }
    throw TestFailure('Introuvable après ${timeout.inSeconds} s : $finder\nÀ l’écran : ${visibleTexts()}');
  }

  Future<void> waitForCount(Finder finder, int count, {required Duration timeout}) async {
    final end = DateTime.now().add(timeout);
    while (finder.evaluate().length < count) {
      if (DateTime.now().isAfter(end)) {
        throw TestFailure('${finder.evaluate().length} sur $count : $finder\nÀ l’écran : ${visibleTexts()}');
      }
      await pump(const Duration(milliseconds: 250));
    }
  }

  List<String> visibleTexts() => [
        for (final element in find.byType(Text).evaluate()) ?(element.widget as Text).data,
      ];
}

String _frenchDate(DateTime date) =>
    '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';
