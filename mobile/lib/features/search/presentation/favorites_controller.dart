import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/connectivity.dart';
import '../../../core/network/result.dart';
import '../data/search_local_store.dart';
import '../data/search_providers.dart';
import '../domain/favorites.dart';

@immutable
class FavoritesState {
  const FavoritesState({this.ids = const {}, this.pending = const [], this.loaded = false});

  static const empty = FavoritesState();

  final Set<String> ids;

  /// Changes made offline, replayed when the network returns.
  final List<FavoriteChange> pending;

  /// The ids are known (offline copy or API): until then nothing is hidden.
  final bool loaded;

  bool contains(String vehicleId) => ids.contains(vehicleId);

  FavoritesState copyWith({Set<String>? ids, List<FavoriteChange>? pending, bool? loaded}) => FavoritesState(
        ids: ids ?? this.ids,
        pending: pending ?? this.pending,
        loaded: loaded ?? this.loaded,
      );
}

/// What to tell the renter after a tap on the heart.
@immutable
class FavoriteFeedback {
  const FavoriteFeedback(this.message) : needsSignIn = false;

  const FavoriteFeedback.signIn()
      : message = null,
        needsSignIn = true;

  final String? message;

  /// Favourites belong to an account (MFC-04F §6).
  final bool needsSignIn;
}

const _offlineMessage = 'Vous êtes hors ligne : le changement sera envoyé dès le retour du réseau.';

/// The hearts of MFC-04F: optimistic toggle with rollback, offline queue
/// replayed when the network returns (PUT and DELETE are idempotent).
class FavoritesController extends Notifier<FavoritesState> {
  String? _userId;
  bool _syncing = false;

  SearchLocalStore get _store => ref.read(searchLocalStoreProvider);

  @override
  FavoritesState build() {
    final userId = _userId = ref.watch(signedInUserIdProvider);
    ref.listen(isOfflineProvider, (wasOffline, offline) {
      if (wasOffline == true && !offline) unawaited(sync());
    });
    if (userId == null) return FavoritesState.empty;
    final pending = _store.readPendingFavorites(userId);
    final cached = _store.readFavoriteIds(userId);
    unawaited(Future.microtask(sync));
    return FavoritesState(ids: _withPending(cached ?? const {}, pending), pending: pending, loaded: cached != null);
  }

  Future<FavoriteFeedback> toggle(String vehicleId) async {
    final userId = _userId;
    if (userId == null) return const FavoriteFeedback.signIn();
    final favorite = !state.contains(vehicleId);
    await _setIds(userId, _apply(state.ids, FavoriteChange(vehicleId: vehicleId, favorite: favorite)));
    final repository = ref.read(searchRepositoryProvider);
    final result = favorite ? await repository.addFavorite(vehicleId) : await repository.removeFavorite(vehicleId);
    if (!ref.mounted || userId != _userId) return const FavoriteFeedback(null);
    switch (result) {
      case Success():
        await _setPending(userId, [for (final change in state.pending) if (change.vehicleId != vehicleId) change]);
        return FavoriteFeedback(favorite ? 'Ajouté à vos favoris.' : 'Retiré de vos favoris.');
      case Failure(:final failure) when failure.isNetwork:
        await _setPending(
          userId,
          enqueueFavoriteChange(state.pending, FavoriteChange(vehicleId: vehicleId, favorite: favorite)),
        );
        return const FavoriteFeedback(_offlineMessage);
      case Failure(:final failure):
        await _setIds(userId, _apply(state.ids, FavoriteChange(vehicleId: vehicleId, favorite: !favorite)));
        return FavoriteFeedback(failure.message);
    }
  }

  /// Replays the queue, then reloads the ids from the API.
  Future<void> sync() async {
    final userId = _userId;
    if (userId == null || _syncing) return;
    _syncing = true;
    try {
      if (!await _replay(userId)) return;
      final result = await ref.read(searchRepositoryProvider).favoriteIds();
      if (!ref.mounted || userId != _userId) return;
      if (result case Success(:final value)) await _setIds(userId, _withPending(value, state.pending));
    } finally {
      _syncing = false;
    }
  }

  /// False when the network is still missing.
  Future<bool> _replay(String userId) async {
    final repository = ref.read(searchRepositoryProvider);
    for (final change in state.pending) {
      final result = change.favorite
          ? await repository.addFavorite(change.vehicleId)
          : await repository.removeFavorite(change.vehicleId);
      if (!ref.mounted || userId != _userId) return false;
      if (result case Failure(:final failure) when failure.isNetwork) return false;
      await _setPending(userId, [for (final other in state.pending) if (other != change) other]);
    }
    return true;
  }

  Future<void> _setIds(String userId, Set<String> ids) async {
    state = state.copyWith(ids: ids, loaded: true);
    await _store.writeFavoriteIds(userId, ids);
  }

  Future<void> _setPending(String userId, List<FavoriteChange> pending) async {
    state = state.copyWith(pending: pending);
    await _store.writePendingFavorites(userId, pending);
  }

  static Set<String> _apply(Set<String> ids, FavoriteChange change) =>
      change.favorite ? {...ids, change.vehicleId} : ({...ids}..remove(change.vehicleId));

  static Set<String> _withPending(Set<String> ids, List<FavoriteChange> pending) =>
      pending.fold(ids, (current, change) => _apply(current, change));
}

final favoritesProvider = NotifierProvider<FavoritesController, FavoritesState>(FavoritesController.new);

/// GET /me/favorites with their status. Offline copy first, then the API.
class FavoriteListController extends AsyncNotifier<List<FavoriteEntry>> {
  @override
  Future<List<FavoriteEntry>> build() async {
    final userId = ref.watch(signedInUserIdProvider);
    if (userId == null) return const [];
    final cached = ref.read(searchLocalStoreProvider).readFavorites(userId);
    if (cached != null) {
      unawaited(Future.microtask(() => _fetch(userId)));
      return cached;
    }
    return switch (await _fetch(userId)) {
      Success(:final value) => value,
      Failure(:final failure) => throw failure,
    };
  }

  Future<void> refresh() async {
    final userId = ref.read(signedInUserIdProvider);
    if (userId == null) return;
    final result = await _fetch(userId);
    if (!ref.mounted) return;
    if (result case Failure(:final failure) when state.value == null) state = AsyncError(failure, StackTrace.current);
  }

  Future<Result<List<FavoriteEntry>>> _fetch(String userId) async {
    final result = await ref.read(searchRepositoryProvider).favorites();
    if (result case Success(:final value)) {
      await ref.read(searchLocalStoreProvider).writeFavorites(userId, value);
      if (ref.mounted) state = AsyncData(value);
    }
    return result;
  }
}

final favoriteListProvider =
    AsyncNotifierProvider<FavoriteListController, List<FavoriteEntry>>(FavoriteListController.new);

/// The list without the favourites removed in the meantime.
final visibleFavoritesProvider = Provider<AsyncValue<List<FavoriteEntry>>>((ref) {
  final favorites = ref.watch(favoritesProvider);
  return ref.watch(favoriteListProvider).whenData(
        (list) => favorites.loaded ? list.where((entry) => favorites.contains(entry.vehicleId)).toList() : list,
      );
});
