import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/domain/user_settings.dart';
import 'package:wayicar/features/settings/presentation/settings_controller.dart';

import '../../../helpers/fixtures.dart';
import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';

const _offline = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

void main() {
  setUpAll(registerFallbacks);

  late MockSettingsRepository settings;
  late ProviderContainer container;
  final initial = UserSettings.fromJson(settingsJson());

  setUp(() {
    settings = MockSettingsRepository();
    when(() => settings.fetch()).thenAnswer((_) async => Success(initial));
    container = makeContainer(
      signedIn: true,
      overrides: [settingsRepositoryProvider.overrideWithValue(settings)],
    );
  });

  SettingsController controller() => container.read(settingsControllerProvider.notifier);

  test('loads the settings', () async {
    expect(await container.read(settingsControllerProvider.future), initial);
  });

  test('applies a change optimistically and keeps the server answer', () async {
    final next = initial.copyWith(gpsAllowed: true);
    when(() => settings.update(any())).thenAnswer((_) async => Success(next));
    await container.read(settingsControllerProvider.future);

    final pending = controller().change(next);
    expect(container.read(settingsControllerProvider).value?.gpsAllowed, isTrue);
    expect(await pending, isNull);

    verify(() => settings.update(next)).called(1);
  });

  test('rolls back when the update fails', () async {
    when(() => settings.update(any())).thenAnswer((_) async => const Failure(_offline));
    await container.read(settingsControllerProvider.future);

    final failure = await controller().change(initial.copyWith(gpsAllowed: true));

    expect(failure, _offline);
    expect(container.read(settingsControllerProvider).value?.gpsAllowed, isFalse);
  });

  test('reset replaces the settings with the defaults', () async {
    final defaults = initial.copyWith(cookiesAccepted: false);
    when(() => settings.reset()).thenAnswer((_) async => Success(defaults));
    await container.read(settingsControllerProvider.future);

    expect(await controller().reset(), isNull);
    expect(container.read(settingsControllerProvider).value, defaults);
  });
}
