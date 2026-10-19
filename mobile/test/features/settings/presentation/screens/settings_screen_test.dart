import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/domain/user_settings.dart';
import 'package:wayicar/features/settings/presentation/screens/settings_screen.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

const _offline = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

void main() {
  setUpAll(registerFallbacks);

  late MockSettingsRepository settings;
  late MockAuthRepository auth;

  setUp(() {
    settings = MockSettingsRepository();
    auth = MockAuthRepository();
    when(() => settings.fetch()).thenAnswer((_) async => Success(UserSettings.fromJson(settingsJson())));
    when(() => auth.logout()).thenAnswer((_) async {});
  });

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const SettingsScreen(),
        signedIn: true,
        overrides: [
          settingsRepositoryProvider.overrideWithValue(settings),
          authRepositoryProvider.overrideWithValue(auth),
        ],
        stubs: [AppRoutes.changePassword, AppRoutes.securityHistory, AppRoutes.deactivate],
      );

  Finder switchFor(String label) => find.widgetWithText(SwitchListTile, label);

  testWidgets('security notifications are always on and cannot be switched off', (tester) async {
    await pump(tester);

    final security = tester.widget<SwitchListTile>(switchFor('Alertes de sécurité'));
    expect(security.value, isTrue);
    expect(security.onChanged, isNull);
    expect(find.text('Toujours activées pour protéger votre compte.'), findsOneWidget);
  });

  testWidgets('saves a channel change', (tester) async {
    when(() => settings.update(any())).thenAnswer((invocation) async =>
        Success(invocation.positionalArguments.single as UserSettings));
    await pump(tester);

    await tester.tap(switchFor('SMS'));
    await tester.pumpAndSettle();

    final sent = verify(() => settings.update(captureAny())).captured.single as UserSettings;
    expect(sent.channels.sms, isFalse);
    expect(tester.widget<SwitchListTile>(switchFor('SMS')).value, isFalse);
  });

  testWidgets('rolls back and explains a failed change', (tester) async {
    when(() => settings.update(any())).thenAnswer((_) async => const Failure(_offline));
    await pump(tester);

    await tester.ensureVisible(switchFor('Localisation GPS'));
    await tester.tap(switchFor('Localisation GPS'));
    await tester.pumpAndSettle();

    expect(tester.widget<SwitchListTile>(switchFor('Localisation GPS')).value, isFalse);
    expect(find.text(AppFailure.networkMessage), findsOneWidget);
  });

  testWidgets('changes the language', (tester) async {
    when(() => settings.update(any())).thenAnswer((invocation) async =>
        Success(invocation.positionalArguments.single as UserSettings));
    await pump(tester);

    await tester.tap(find.text('Langue'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('English'));
    await tester.pumpAndSettle();

    final sent = verify(() => settings.update(captureAny())).captured.single as UserSettings;
    expect(sent.language, AppLanguage.en);
  });

  testWidgets('shows an error with retry when settings cannot load', (tester) async {
    when(() => settings.fetch()).thenAnswer((_) async => const Failure(_offline));
    await pump(tester);

    expect(find.text(AppFailure.networkMessage), findsOneWidget);
    expect(find.text('Réessayer'), findsOneWidget);
  });

  for (final (label, route) in [
    ('Modifier le mot de passe', AppRoutes.changePassword),
    ('Historique de sécurité', AppRoutes.securityHistory),
    ('Désactiver mon compte', AppRoutes.deactivate),
  ]) {
    testWidgets('opens « $label »', (tester) async {
      await pump(tester);

      await tester.scrollUntilVisible(find.text(label), 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text(label));
    await tester.pumpAndSettle();
      await tester.tap(find.text(label));
      await tester.pumpAndSettle();

      expect(find.text(stubFor(route)), findsOneWidget);
    });
  }

  testWidgets('logs out of every device after confirmation', (tester) async {
    when(() => auth.logoutAll()).thenAnswer((_) async => const Success(null));
    await pump(tester);

    await tester.scrollUntilVisible(find.text('Se déconnecter de tous les appareils'), 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text('Se déconnecter de tous les appareils'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Se déconnecter de tous les appareils'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Tout déconnecter'));
    await tester.pumpAndSettle();

    verify(() => auth.logoutAll()).called(1);
    final container = ProviderScope.containerOf(tester.element(find.byType(SettingsScreen)));
    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });
}
