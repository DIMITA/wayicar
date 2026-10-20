import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/app_failure.dart';
import '../../core/network/result.dart';
import '../../core/utils/clock.dart';
import '../data/offline_copy_store.dart';
import '../models/paged_result.dart';
import 'current_user_id.dart';

/// A value shown on screen; [savedAt] is set while it is the offline copy.
@immutable
class Snapshot<T> {
  const Snapshot(this.value, {this.savedAt});

  final T value;
  final DateTime? savedAt;
}

/// The decoded copy under [key], or null when there is none or it no longer
/// parses.
({V value, DateTime savedAt})? _readCopy<V>(
  Ref ref,
  OfflineCopyStore store,
  String key,
  V Function(Object? json) decode,
) {
  final userId = ref.read(currentUserIdProvider);
  final cached = userId == null ? null : store.read(userId, key);
  if (cached == null) return null;
  try {
    return (value: decode(cached.value), savedAt: cached.savedAt);
  } on TypeError {
    // A copy written by an older version of the app: ignored, not fatal.
    return null;
  }
}

void _writeCopy(Ref ref, OfflineCopyStore store, String key, Object? json) {
  final userId = ref.read(currentUserIdProvider);
  if (userId == null) return;
  unawaited(store.write(userId, key, json, ref.read(clockProvider)()));
}

/// One resource of the API with its offline copy: the copy first, then the
/// API, each fresh answer written back. Reads only: changes always go
/// through the API.
abstract class CachedResourceController<T> extends AsyncNotifier<Snapshot<T>> {
  String get cacheKey;

  /// Where the offline copy lives.
  @protected
  OfflineCopyStore get localStore;

  Future<Result<T>> fetch();

  T decode(Object? json);

  Object? encode(T value);

  @override
  Future<Snapshot<T>> build() async {
    ref.watch(currentUserIdProvider);
    final copy = _readCopy(ref, localStore, cacheKey, decode);
    if (copy != null) {
      unawaited(Future.microtask(refresh));
      return Snapshot(copy.value, savedAt: copy.savedAt);
    }
    return switch (await fetch()) {
      Success(:final value) => Snapshot(_remember(value)),
      Failure(:final failure) => throw failure,
    };
  }

  /// Keeps what is shown when the network is down.
  Future<AppFailure?> refresh() async {
    final result = await fetch();
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        show(value);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  @protected
  void show(T value) => state = AsyncData(Snapshot(_remember(value)));

  T _remember(T value) {
    _writeCopy(ref, localStore, cacheKey, encode(value));
    return value;
  }
}

@immutable
class PagedState<T> {
  const PagedState({
    this.items = const AsyncLoading(),
    this.page = 0,
    this.hasMore = false,
    this.loadingMore = false,
    this.savedAt,
  });

  final AsyncValue<List<T>> items;
  final int page;
  final bool hasMore;
  final bool loadingMore;

  /// Set while the list is the offline copy.
  final DateTime? savedAt;

  PagedState<T> copyWith({
    AsyncValue<List<T>>? items,
    int? page,
    bool? hasMore,
    bool? loadingMore,
    DateTime? Function()? savedAt,
  }) => PagedState(
    items: items ?? this.items,
    page: page ?? this.page,
    hasMore: hasMore ?? this.hasMore,
    loadingMore: loadingMore ?? this.loadingMore,
    savedAt: savedAt == null ? this.savedAt : savedAt(),
  );
}

/// A paged list: its first page is kept for offline reading.
abstract class PagedController<T> extends Notifier<PagedState<T>> {
  String get cacheKey;

  @protected
  OfflineCopyStore get localStore;

  Future<Result<PagedResult<T>>> fetchPage(int page);

  T decodeItem(Map<String, dynamic> json);

  Map<String, dynamic> rawOf(T item);

  @override
  PagedState<T> build() {
    ref.watch(currentUserIdProvider);
    unawaited(Future.microtask(refresh));
    final copy = _readCopy(
      ref,
      localStore,
      cacheKey,
      (json) => (json as List).cast<Map<String, dynamic>>().map(decodeItem).toList(),
    );
    return copy == null ? PagedState<T>() : PagedState<T>(items: AsyncData(copy.value), savedAt: copy.savedAt);
  }

  Future<AppFailure?> refresh() async {
    final key = cacheKey;
    final result = await fetchPage(1);
    if (!ref.mounted || key != cacheKey) return null;
    switch (result) {
      case Success(:final value):
        _writeCopy(ref, localStore, cacheKey, [for (final item in value.items) rawOf(item)]);
        state = PagedState(items: AsyncData(value.items), page: 1, hasMore: value.hasMore);
        return null;
      case Failure(:final failure):
        if (!state.items.hasValue) state = state.copyWith(items: AsyncError(failure, StackTrace.current));
        return failure;
    }
  }

  Future<AppFailure?> loadMore() async {
    final current = state.items.value;
    if (current == null || !state.hasMore || state.loadingMore) return null;
    final key = cacheKey;
    state = state.copyWith(loadingMore: true);
    final result = await fetchPage(state.page + 1);
    if (!ref.mounted || key != cacheKey) return null;
    switch (result) {
      case Success(:final value):
        state = state.copyWith(
          items: AsyncData([...current, ...value.items]),
          page: value.page,
          hasMore: value.hasMore,
          loadingMore: false,
        );
        return null;
      case Failure(:final failure):
        state = state.copyWith(loadingMore: false);
        return failure;
    }
  }
}
