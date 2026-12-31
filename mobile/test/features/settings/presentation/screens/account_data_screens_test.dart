import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/features/settings/data/api_settings_repository.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/presentation/screens/data_export_screen.dart';
import 'package:wayicar/features/settings/presentation/screens/delete_account_screen.dart';
import 'package:wayicar/shared/data/file_download.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';

import '../../../../helpers/fake_http_adapter.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockSettingsRepository settings;
  final saved = <String>[];

  setUp(() {
    settings = MockSettingsRepository();
    saved.clear();
  });

  Future<void> pump(WidgetTester tester, Widget screen) => pumpScreen(tester, screen, signedIn: true, overrides: [
        settingsRepositoryProvider.overrideWithValue(settings),
        authRepositoryProvider.overrideWithValue(MockAuthRepository()),
        fileSaverProvider.overrideWithValue((file) async {
          saved.add(file.filename);
          return '/docs/${file.filename}';
        }),
      ]);

  test('export and deletion send the password', () async {
    final adapter = FakeHttpAdapter()
      ..enqueueJson(200, {'profile': <String, dynamic>{}})
      ..enqueueJson(204);
    final api = ApiSettingsRepository(fakeDio(adapter));
    final file = (await api.exportData('pw') as Success<DownloadedFile>).value;
    expect(String.fromCharCodes(file.bytes), contains('profile'));
    await api.deleteAccount('pw');
    final last = adapter.requests.last;
    expect((last.method, last.path), ('DELETE', '/me'));
    expect(last.data, {'password': 'pw'});
  });

  testWidgets('a wrong password saves nothing, the right one keeps the file', (tester) async {
    when(() => settings.exportData('non')).thenAnswer((_) async =>
        const Failure(AppFailure(code: 'CURRENT_PASSWORD_INVALID', message: 'Le mot de passe est incorrect.')));
    when(() => settings.exportData('oui')).thenAnswer(
        (_) async => Success(DownloadedFile(bytes: DownloadedFile.empty.bytes, filename: 'mes-donnees.json')));
    await pump(tester, const DataExportScreen());
    for (final password in ['non', 'oui']) {
      await tester.enterText(find.byType(TextField), password);
      await tester.pump();
      await tester.tap(find.text('Télécharger'));
      await tester.pumpAndSettle();
      expect(find.text('Le mot de passe est incorrect.'), password == 'non' ? findsOneWidget : findsNothing);
    }
    expect(saved, ['mes-donnees.json']);
    expect(find.textContaining('mes-donnees.json'), findsOneWidget);
  });

  testWidgets('the account is deleted after a confirmation, and the session ends', (tester) async {
    when(() => settings.deleteAccount('secret')).thenAnswer((_) async => const Success(null));
    await pump(tester, const DeleteAccountScreen());
    await tester.enterText(find.byType(TextField), 'secret');
    await tester.pump();
    await tester.tap(find.byType(DangerButton));
    await tester.pumpAndSettle();
    verifyNever(() => settings.deleteAccount(any()));
    await tester.tap(find.text('Supprimer définitivement'));
    await tester.pumpAndSettle();
    verify(() => settings.deleteAccount('secret')).called(1);
    final container = ProviderScope.containerOf(tester.element(find.byType(Navigator).first));
    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });
}
