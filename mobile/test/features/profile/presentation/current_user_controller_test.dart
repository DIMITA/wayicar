import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/profile/domain/profile_update.dart';
import 'package:wayicar/features/profile/presentation/current_user_controller.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../helpers/fixtures.dart';
import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';

const _offline = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

void main() {
  setUpAll(registerFallbacks);

  late MockProfileRepository profile;
  late ProviderContainer container;

  setUp(() {
    profile = MockProfileRepository();
    container = makeContainer(
      signedIn: true,
      overrides: [profileRepositoryProvider.overrideWithValue(profile)],
    );
  });

  CurrentUserController controller() => container.read(currentUserProvider.notifier);

  test('shows the cached user immediately, then the fresh one', () async {
    final cached = AppUser.fromJson(userJson(firstName: 'Ancien'));
    final fresh = AppUser.fromJson(userJson(firstName: 'Nouveau'));
    when(() => profile.cachedUser()).thenReturn(cached);
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(fresh));

    expect(await container.read(currentUserProvider.future), cached);
    await pumpEventQueue();

    expect(container.read(currentUserProvider).value, fresh);
  });

  test('keeps the cached user when offline', () async {
    final cached = sampleUser();
    when(() => profile.cachedUser()).thenReturn(cached);
    when(() => profile.fetchMe()).thenAnswer((_) async => const Failure(_offline));

    await container.read(currentUserProvider.future);
    await pumpEventQueue();

    expect(container.read(currentUserProvider).value, cached);
  });

  test('errors without cache and without network', () async {
    when(() => profile.cachedUser()).thenReturn(null);
    when(() => profile.fetchMe()).thenAnswer((_) async => const Failure(_offline));

    await expectLater(container.read(currentUserProvider.future), throwsA(_offline));
  });

  test('updateProfile replaces the user on success', () async {
    when(() => profile.cachedUser()).thenReturn(sampleUser());
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
    final updated = AppUser.fromJson(userJson(city: 'Parakou'));
    when(() => profile.updateMe(any())).thenAnswer((_) async => Success(updated));
    await container.read(currentUserProvider.future);

    final failure = await controller().updateProfile(const ProfileUpdate(city: 'Parakou'));

    expect(failure, isNull);
    expect(container.read(currentUserProvider).value?.city, 'Parakou');
  });

  test('updateProfile returns the failure and keeps the user', () async {
    when(() => profile.cachedUser()).thenReturn(sampleUser());
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
    when(() => profile.updateMe(any())).thenAnswer((_) async => const Failure(_offline));
    await container.read(currentUserProvider.future);

    expect(await controller().updateProfile(const ProfileUpdate(city: 'X')), _offline);
    expect(container.read(currentUserProvider).value?.city, 'Cotonou');
  });

  test('uploadPhoto validates the file before sending it', () async {
    when(() => profile.cachedUser()).thenReturn(sampleUser());
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
    await container.read(currentUserProvider.future);

    final failure = await controller().uploadPhoto(bytes: Uint8List(10), fileName: 'a.heic');

    expect(failure?.code, 'FILE_TYPE_UNSUPPORTED');
    verifyNever(() => profile.uploadPhoto(bytes: any(named: 'bytes'), fileName: any(named: 'fileName')));
  });

  test('becomeOwner adds the OWNER role', () async {
    when(() => profile.cachedUser()).thenReturn(sampleUser());
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
    when(() => profile.addRole(any()))
        .thenAnswer((_) async => Success(sampleUser(roles: ['DRIVER', 'OWNER'])));
    await container.read(currentUserProvider.future);

    expect(await controller().becomeOwner(), isNull);

    verify(() => profile.addRole(UserRole.owner)).called(1);
    expect(container.read(currentUserProvider).value?.isOwner, isTrue);
  });

  test('confirmEmail replaces the user', () async {
    when(() => profile.cachedUser()).thenReturn(sampleUser(emailVerified: false));
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser(emailVerified: false)));
    when(() => profile.confirmEmail(any())).thenAnswer((_) async => Success(sampleUser()));
    await container.read(currentUserProvider.future);

    expect(await controller().confirmEmail('111111'), isNull);
    expect(container.read(currentUserProvider).value?.emailVerified, isTrue);
  });
}
