import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/presentation/screens/deactivate_account_screen.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockSettingsRepository settings;
  late MockAuthRepository auth;

  setUp(() {
    settings = MockSettingsRepository();
    auth = MockAuthRepository();
    when(() => auth.logout()).thenAnswer((_) async {});
  });

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const DeactivateAccountScreen(),
        signedIn: true,
        overrides: [
          settingsRepositoryProvider.overrideWithValue(settings),
          authRepositoryProvider.overrideWithValue(auth),
        ],
      );

  Finder deactivateButton() => find.widgetWithText(OutlinedButton, 'Désactiver mon compte');

  testWidgets('requires the password', (tester) async {
    await pump(tester);

    expect(tester.widget<OutlinedButton>(deactivateButton()).onPressed, isNull);
    await tester.enterText(find.byType(TextField), 'secret');
    await tester.pump();
    expect(tester.widget<OutlinedButton>(deactivateButton()).onPressed, isNotNull);
  });

  testWidgets('deactivates after confirmation and signs out', (tester) async {
    when(() => settings.deactivate(any())).thenAnswer((_) async => const Success(null));
    await pump(tester);

    await tester.enterText(find.byType(TextField), 'secret');
    await tester.pump();
    await tester.tap(deactivateButton());
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(DangerButton, 'Désactiver'));
    await tester.pumpAndSettle();

    verify(() => settings.deactivate('secret')).called(1);
    final container = ProviderScope.containerOf(tester.element(find.byType(DeactivateAccountScreen)));
    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });

  testWidgets('explains why deactivation is refused', (tester) async {
    when(() => settings.deactivate(any())).thenAnswer((_) async => const Failure(AppFailure(
          code: 'ACTIVE_RESERVATION',
          message: 'Vous avez une réservation en cours.',
        )));
    await pump(tester);

    await tester.enterText(find.byType(TextField), 'secret');
    await tester.pump();
    await tester.tap(deactivateButton());
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(DangerButton, 'Désactiver'));
    await tester.pumpAndSettle();

    expect(find.text('Vous avez une réservation en cours.'), findsOneWidget);
  });
}
