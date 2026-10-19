import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';

ProviderContainer makeContainer({
  bool signedIn = false,
  List<Override> overrides = const [],
}) =>
    ProviderContainer.test(
      retry: (_, _) => null,
      overrides: [
        initialSessionProvider.overrideWithValue(
          signedIn ? SessionStatus.authenticated : SessionStatus.unauthenticated,
        ),
        ...overrides,
      ],
    );
