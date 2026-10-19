import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../data/settings_providers.dart';
import '../domain/security_event.dart';

/// GET /me/security-events, newest first (RM-09).
final securityEventsProvider = FutureProvider.autoDispose<List<SecurityEvent>>((ref) async {
  return switch (await ref.watch(settingsRepositoryProvider).securityEvents()) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
