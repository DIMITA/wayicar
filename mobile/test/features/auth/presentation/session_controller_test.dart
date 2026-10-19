import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/session_events.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';

import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';

void main() {
  late MockAuthRepository auth;

  setUp(() => auth = MockAuthRepository());

  test('starts from the restored session status', () {
    final signedIn = makeContainer(signedIn: true, overrides: [
      authRepositoryProvider.overrideWithValue(auth),
    ]);
    expect(signedIn.read(sessionControllerProvider), SessionStatus.authenticated);

    final signedOut = makeContainer(overrides: [authRepositoryProvider.overrideWithValue(auth)]);
    expect(signedOut.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });

  test('signedIn switches to authenticated', () {
    final container = makeContainer(overrides: [authRepositoryProvider.overrideWithValue(auth)]);

    container.read(sessionControllerProvider.notifier).signedIn();

    expect(container.read(sessionControllerProvider), SessionStatus.authenticated);
  });

  test('logout clears the session through the repository', () async {
    when(() => auth.logout()).thenAnswer((_) async {});
    final container = makeContainer(
      signedIn: true,
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
    );

    await container.read(sessionControllerProvider.notifier).logout();

    verify(() => auth.logout()).called(1);
    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });

  test('an expired session event signs the user out', () async {
    final container = makeContainer(
      signedIn: true,
      overrides: [authRepositoryProvider.overrideWithValue(auth)],
    );
    container.listen(sessionControllerProvider, (_, _) {});

    container.read(sessionEventsProvider).notifyExpired();
    await pumpEventQueue();

    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });
}
