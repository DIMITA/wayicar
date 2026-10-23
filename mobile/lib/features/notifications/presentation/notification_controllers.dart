import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../shared/data/offline_copy_store.dart';
import '../../../shared/models/paged_result.dart';
import '../../../shared/state/cached_resource.dart';
import '../../../shared/state/current_user_id.dart';
import '../../../shared/state/offline_guard.dart';
import '../data/notifications_providers.dart';
import '../domain/notification_models.dart';
import '../domain/notification_rules.dart';
import '../domain/notifications_repository.dart';

const notificationsPageSize = 20;

NotificationsRepository _repository(Ref ref) => ref.read(notificationsRepositoryProvider);

/// The unread badge (MFC-09D §6): refreshed with each page of the centre,
/// after each action, and every [unreadPollIntervalProvider].
class UnreadCountController extends Notifier<int> {
  @override
  int build() {
    if (ref.watch(currentUserIdProvider) == null) return 0;
    final interval = ref.watch(unreadPollIntervalProvider);
    if (interval != null) {
      final timer = Timer.periodic(interval, (_) => refresh());
      ref.onDispose(timer.cancel);
    }
    unawaited(Future.microtask(refresh));
    return 0;
  }

  Future<void> refresh() async {
    final result = await _repository(ref).unreadCount();
    if (ref.mounted && result is Success<int>) state = result.value;
  }

  void set(int count) => state = count < 0 ? 0 : count;
}

final unreadCountProvider = NotifierProvider<UnreadCountController, int>(UnreadCountController.new);

class InboxFilterController extends Notifier<InboxFilter> {
  @override
  InboxFilter build() => const InboxFilter();

  void set(InboxFilter filter) => state = filter;
}

final inboxFilterProvider = NotifierProvider<InboxFilterController, InboxFilter>(InboxFilterController.new);

/// MFC-09D · the centre: unread critical alerts first, then the newest.
/// Readable offline from the last copy of each filter; every action needs
/// the network and is applied on screen once the API agrees.
class NotificationCenterController extends PagedController<AppNotification> {
  InboxFilter _filter = const InboxFilter();

  @override
  OfflineCopyStore get localStore => ref.read(notificationsLocalStoreProvider);

  @override
  String get cacheKey => 'inbox:${_filter.key}';

  @override
  PagedState<AppNotification> build() {
    _filter = ref.watch(inboxFilterProvider);
    return super.build();
  }

  @override
  Future<Result<PagedResult<AppNotification>>> fetchPage(int page) async {
    final result = await _repository(ref).inbox(_filter, page: page, pageSize: notificationsPageSize);
    if (result case Success(:final value) when ref.mounted) {
      ref.read(unreadCountProvider.notifier).set(value.unreadCount);
    }
    return switch (result) {
      Success(:final value) => Success(value.page),
      Failure(:final failure) => Failure(failure),
    };
  }

  @override
  AppNotification decodeItem(Map<String, dynamic> json) => AppNotification.fromJson(json);

  @override
  Map<String, dynamic> rawOf(AppNotification item) => item.raw;

  /// Opening a notification reads it.
  Future<AppFailure?> open(AppNotification notification) =>
      notification.read ? Future.value() : markRead(notification);

  Future<AppFailure?> markRead(AppNotification notification) =>
      _change(notification, () => _repository(ref).markRead(notification.id), unreadDelta: -1);

  Future<AppFailure?> markUnread(AppNotification notification) =>
      _change(notification, () => _repository(ref).markUnread(notification.id), unreadDelta: 1);

  Future<AppFailure?> archive(AppNotification notification) =>
      _change(notification, () => _repository(ref).archive(notification.id), remove: true);

  Future<AppFailure?> unarchive(AppNotification notification) =>
      _change(notification, () => _repository(ref).unarchive(notification.id), remove: true);

  Future<AppFailure?> delete(AppNotification notification) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await _repository(ref).delete(notification.id);
    if (!ref.mounted) return null;
    if (result case Failure(:final failure)) return failure;
    _replace(notification.id, null);
    if (!notification.read && !notification.archived) _shiftUnread(-1);
    return null;
  }

  Future<AppFailure?> readAll() async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await _repository(ref).readAll();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        ref.read(unreadCountProvider.notifier).set(value);
        return refresh();
      case Failure(:final failure):
        return failure;
    }
  }

  Future<AppFailure?> _change(
    AppNotification notification,
    Future<Result<AppNotification>> Function() call, {
    int unreadDelta = 0,
    bool remove = false,
  }) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        final hidesUnread = remove && !notification.read && !notification.archived;
        final showsUnread = remove && notification.archived && !notification.read;
        _replace(notification.id, remove ? null : value);
        _shiftUnread(hidesUnread ? -1 : (showsUnread ? 1 : unreadDelta));
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  void _replace(String id, AppNotification? next) {
    final items = state.items.value;
    if (items == null) return;
    state = state.copyWith(
      items: AsyncData([
        for (final item in items)
          if (item.id != id) item else ?next,
      ]),
    );
  }

  void _shiftUnread(int delta) {
    if (delta == 0) return;
    final counter = ref.read(unreadCountProvider.notifier);
    counter.set(ref.read(unreadCountProvider) + delta);
  }
}

final notificationCenterProvider =
    NotifierProvider.autoDispose<NotificationCenterController, PagedState<AppNotification>>(
      NotificationCenterController.new,
    );

/// MFC-09B · preferences, applied at once by the API. A change made on
/// another device in between is reloaded, never overwritten.
class NotificationPreferencesController extends AsyncNotifier<NotificationPreferences> {
  @override
  Future<NotificationPreferences> build() async => switch (await _repository(ref).preferences()) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };

  Future<AppFailure?> setChannel(NotificationChannel channel, bool enabled) =>
      _update(PreferencesChange(channels: {channel: enabled}));

  Future<AppFailure?> setCategory(NotificationCategory category, bool enabled) =>
      _update(PreferencesChange(categories: {category: enabled}));

  Future<AppFailure?> setQuietHours(QuietHours? hours) =>
      _update(hours == null ? const PreferencesChange(clearQuietHours: true) : PreferencesChange(quietHours: hours));

  Future<AppFailure?> reset() => _apply(() => _repository(ref).resetPreferences());

  Future<AppFailure?> _update(PreferencesChange change) {
    final current = state.value;
    if (current == null) return Future.value();
    return _apply(() => _repository(ref).updatePreferences(change, version: current.version));
  }

  Future<AppFailure?> _apply(Future<Result<NotificationPreferences>> Function() call) async {
    if (offlineGuard(ref) case final offline?) return offline;
    final result = await call();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData(value);
        return null;
      case Failure(:final failure):
        if (failure.code == 'PREFERENCES_VERSION_CHANGED') ref.invalidateSelf();
        return failure;
    }
  }
}

final notificationPreferencesProvider =
    AsyncNotifierProvider.autoDispose<NotificationPreferencesController, NotificationPreferences>(
      NotificationPreferencesController.new,
    );
