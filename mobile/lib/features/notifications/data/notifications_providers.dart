import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/data/offline_copy_store.dart';
import '../domain/notifications_repository.dart';
import 'api_notifications_repository.dart';

final notificationsRepositoryProvider = Provider<NotificationsRepository>(
  (ref) => ApiNotificationsRepository(dio: ref.watch(dioProvider)),
);

/// Hive box of the offline copy of the centre (same format as the payment
/// copies).
const notificationsBoxName = 'notifications';

/// Overridden in `main` once the Hive box is open.
final notificationsLocalStoreProvider = Provider<OfflineCopyStore>(
  (ref) => throw UnimplementedError('notificationsLocalStoreProvider must be overridden'),
);

/// How often the unread badge asks the API, between two pushes (D-065).
/// Null: never (tests).
final unreadPollIntervalProvider = Provider<Duration?>((ref) => const Duration(minutes: 1));
