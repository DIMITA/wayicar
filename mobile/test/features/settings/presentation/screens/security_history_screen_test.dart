import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/domain/security_event.dart';
import 'package:wayicar/features/settings/presentation/screens/security_history_screen.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockSettingsRepository settings;

  setUp(() => settings = MockSettingsRepository());

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const SecurityHistoryScreen(),
        signedIn: true,
        overrides: [settingsRepositoryProvider.overrideWithValue(settings)],
      );

  testWidgets('lists the events with date, device and failures', (tester) async {
    when(() => settings.securityEvents()).thenAnswer((_) async => Success([
          SecurityEvent(
            id: 'e1',
            type: 'LOGIN_SUCCEEDED',
            occurredAt: DateTime(2026, 10, 19, 10, 15),
            ipMasked: '197.234.x.x',
            device: 'iPhone',
            result: 'SUCCESS',
          ),
          SecurityEvent(
            id: 'e2',
            type: 'LOGIN_FAILED',
            occurredAt: DateTime(2026, 10, 18, 8, 5),
            ipMasked: null,
            device: null,
            result: 'FAILURE',
          ),
        ]));
    await pump(tester);

    expect(find.text('Connexion réussie'), findsOneWidget);
    expect(find.text('19 oct. 2026 à 10h15 · iPhone · 197.234.x.x'), findsOneWidget);
    expect(find.text('Tentative de connexion échouée'), findsOneWidget);
    expect(find.text('Échec'), findsOneWidget);
  });

  testWidgets('shows an empty state', (tester) async {
    when(() => settings.securityEvents()).thenAnswer((_) async => const Success([]));
    await pump(tester);

    expect(find.text('Aucun événement pour le moment.'), findsOneWidget);
  });

  testWidgets('shows an error with retry', (tester) async {
    when(() => settings.securityEvents()).thenAnswer((_) async => const Failure(
          AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage),
        ));
    await pump(tester);

    expect(find.text(AppFailure.networkMessage), findsOneWidget);
    when(() => settings.securityEvents()).thenAnswer((_) async => const Success([]));
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.text('Aucun événement pour le moment.'), findsOneWidget);
  });
}
