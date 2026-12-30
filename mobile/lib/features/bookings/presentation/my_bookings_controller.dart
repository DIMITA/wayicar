import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/booking_local_store.dart';
import '../data/booking_providers.dart';
import '../domain/booking.dart';
import '../domain/booking_codes.dart';

const bookingsPageSize = 20;

@immutable
class MyBookingsState {
  const MyBookingsState({
    this.role,
    this.group = BookingStatusGroup.upcoming,
    this.items = const AsyncLoading(),
    this.page = 0,
    this.hasMore = false,
    this.loadingMore = false,
    this.savedAt,
    this.upcomingCount,
  });

  /// Null: both roles mixed (`role` omitted).
  final BookingRole? role;
  final BookingStatusGroup group;
  final AsyncValue<List<BookingSummary>> items;
  final int page;
  final bool hasMore;
  final bool loadingMore;

  /// Set while the list is the offline copy.
  final DateTime? savedAt;

  /// « À venir (2) », kept while another tab is shown.
  final int? upcomingCount;

  String get filterKey => '${role?.apiName ?? 'ALL'}:${group.name}';

  MyBookingsState copyWith({
    AsyncValue<List<BookingSummary>>? items,
    int? page,
    bool? hasMore,
    bool? loadingMore,
    DateTime? Function()? savedAt,
    int? upcomingCount,
  }) =>
      MyBookingsState(
        role: role,
        group: group,
        items: items ?? this.items,
        page: page ?? this.page,
        hasMore: hasMore ?? this.hasMore,
        loadingMore: loadingMore ?? this.loadingMore,
        savedAt: savedAt == null ? this.savedAt : savedAt(),
        upcomingCount: upcomingCount ?? this.upcomingCount,
      );
}

/// « Mes réservations » (MFC-05G): filters by role and status, pages of 20.
/// The first page of each filter is kept for offline reading.
class MyBookingsController extends Notifier<MyBookingsState> {
  @override
  MyBookingsState build() {
    ref.watch(currentUserIdProvider);
    unawaited(Future.microtask(refresh));
    return _withCopy(const MyBookingsState());
  }

  void setRole(BookingRole? role) {
    if (role == state.role) return;
    state = _withCopy(MyBookingsState(role: role, group: state.group));
    unawaited(refresh());
  }

  void setGroup(BookingStatusGroup group) {
    if (group == state.group) return;
    state = _withCopy(MyBookingsState(role: state.role, group: group, upcomingCount: state.upcomingCount));
    unawaited(refresh());
  }

  /// First page. Keeps what is shown when the network is down.
  Future<AppFailure?> refresh() async {
    final filter = state.filterKey;
    final result = await _fetch(1);
    if (!ref.mounted || state.filterKey != filter) return null;
    switch (result) {
      case Success(:final value):
        _remember(value.items);
        state = state.copyWith(
          items: AsyncData(value.items),
          page: 1,
          hasMore: value.hasMore,
          savedAt: () => null,
          upcomingCount: state.group == BookingStatusGroup.upcoming ? value.total : null,
        );
        return null;
      case Failure(:final failure):
        if (!state.items.hasValue) state = state.copyWith(items: AsyncError(failure, StackTrace.current));
        return failure;
    }
  }

  Future<AppFailure?> loadMore() async {
    final current = state.items.value;
    if (current == null || !state.hasMore || state.loadingMore) return null;
    final filter = state.filterKey;
    state = state.copyWith(loadingMore: true);
    final result = await _fetch(state.page + 1);
    if (!ref.mounted || state.filterKey != filter) return null;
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

  Future<Result<BookingPage>> _fetch(int page) => ref.read(bookingRepositoryProvider).list(
        role: state.role,
        statuses: state.group.statuses,
        page: page,
        pageSize: bookingsPageSize,
      );

  MyBookingsState _withCopy(MyBookingsState next) {
    final userId = ref.read(currentUserIdProvider);
    final cached = userId == null ? null : ref.read(bookingLocalStoreProvider).readList(userId, next.filterKey);
    if (cached == null) return next;
    return next.copyWith(
      items: AsyncData(cached.value),
      savedAt: () => cached.savedAt,
      upcomingCount: next.group == BookingStatusGroup.upcoming ? cached.value.length : null,
    );
  }

  void _remember(List<BookingSummary> items) {
    final userId = ref.read(currentUserIdProvider);
    if (userId == null) return;
    unawaited(ref.read(bookingLocalStoreProvider).writeList(userId, state.filterKey, items, ref.read(clockProvider)()));
  }
}

final myBookingsProvider = NotifierProvider<MyBookingsController, MyBookingsState>(MyBookingsController.new);
