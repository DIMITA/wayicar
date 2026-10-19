import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/presentation/screens/change_password_screen.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockSettingsRepository settings;

  setUp(() => settings = MockSettingsRepository());

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const ChangePasswordScreen(),
        signedIn: true,
        overrides: [settingsRepositoryProvider.overrideWithValue(settings)],
      );

  Finder saveButton() => find.widgetWithText(FilledButton, 'Modifier le mot de passe');

  Future<void> fillIn(WidgetTester tester) async {
    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'ancien-mot-de-passe');
    await tester.enterText(fields.at(1), 'Baobab-2026!');
    await tester.enterText(fields.at(2), 'Baobab-2026!');
    await tester.pump();
  }

  testWidgets('requires the current password and a valid new one', (tester) async {
    await pump(tester);
    expect(tester.widget<FilledButton>(saveButton()).onPressed, isNull);

    await fillIn(tester);

    expect(tester.widget<FilledButton>(saveButton()).onPressed, isNotNull);
  });

  testWidgets('changes the password', (tester) async {
    when(() => settings.changePassword(current: any(named: 'current'), next: any(named: 'next')))
        .thenAnswer((_) async => const Success(null));
    await pump(tester);

    await fillIn(tester);
    await tester.tap(saveButton());
    await tester.pumpAndSettle();

    verify(() => settings.changePassword(current: 'ancien-mot-de-passe', next: 'Baobab-2026!')).called(1);
    expect(find.text('Mot de passe modifié.'), findsOneWidget);
  });

  testWidgets('shows a wrong current password', (tester) async {
    when(() => settings.changePassword(current: any(named: 'current'), next: any(named: 'next')))
        .thenAnswer((_) async => const Failure(AppFailure(
              code: 'CURRENT_PASSWORD_INVALID',
              message: 'Le mot de passe actuel est incorrect.',
            )));
    await pump(tester);

    await fillIn(tester);
    await tester.tap(saveButton());
    await tester.pumpAndSettle();

    expect(find.text('Le mot de passe actuel est incorrect.'), findsOneWidget);
  });
}
