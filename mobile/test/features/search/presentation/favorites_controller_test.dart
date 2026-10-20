import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/profile/presentation/current_user_controller.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/domain/favorites.dart';
import 'package:wayicar/features/search/presentation/favorites_controller.dart';

import '../../../helpers/test_container.dart';
import '../search_fakes.dart';
import '../search_fixtures.dart';

void main() {
  setUpAll(registerSearchFallbacks);

  late MockSearchRepository repository;
  late MemorySearchLocalStore store;
  late StreamController<bool> network;

  setUp(() {
    repository = emptySearchRepository();
    store = MemorySearchLocalStore();
    network = StreamController<bool>.broadcast();
  });

  tearDown(() => network.close());

  Future<ProviderContainer> start({bool signedIn = true}) async {
    final container = makeContainer(
      signedIn: signedIn,
      overrides: searchOverrides(repository: repository, store: store, connectivity: network.stream),
    );
    container.listen(favoritesProvider, (_, _) {});
    if (signedIn) await container.read(currentUserProvider.future);
    await pumpEventQueue();
    return container;
  }

  test('a visitor is asked to sign in, nothing is sent', () async {
    final container = await start(signedIn: false);

    final feedback = await container.read(favoritesProvider.notifier).toggle('v1');

    expect(feedback.needsSignIn, isTrue);
    verifyNever(() => repository.addFavorite(any()));
  });

  test('loads the ids from the offline copy, then from the API', () async {
    store.favoriteIds['u1'] = {'cached'};
    when(() => repository.favoriteIds()).thenAnswer((_) async => const Success({'v1', 'v2'}));

    final container = await start();

    expect(container.read(favoritesProvider).ids, {'v1', 'v2'});
    expect(store.favoriteIds['u1'], {'v1', 'v2'});
  });

  test('adding shows the heart at once, then confirms', () async {
    final added = Completer<Result<void>>();
    when(() => repository.addFavorite('v1')).thenAnswer((_) => added.future);
    final container = await start();

    final feedback = container.read(favoritesProvider.notifier).toggle('v1');
    expect(container.read(favoritesProvider).ids, {'v1'});
    added.complete(const Success(null));

    expect((await feedback).message, 'Ajouté à vos favoris.');
    expect(store.favoriteIds['u1'], {'v1'});
  });

  test('a refusal rolls the heart back and explains why', () async {
    when(() => repository.addFavorite('v1')).thenAnswer(
      (_) async => Failure(apiError('FAVORITES_LIMIT_REACHED', 'Vous avez atteint la limite de 200 favoris.')),
    );
    final container = await start();

    final feedback = await container.read(favoritesProvider.notifier).toggle('v1');

    expect(container.read(favoritesProvider).ids, isEmpty);
    expect(feedback.message, 'Vous avez atteint la limite de 200 favoris.');
  });

  test('offline, the change is kept, queued, then replayed when the network returns', () async {
    when(() => repository.favoriteIds()).thenAnswer((_) async => const Success({'v2'}));
    final container = await start();
    when(() => repository.removeFavorite('v2')).thenAnswer((_) async => const Failure(offline));

    final feedback = await container.read(favoritesProvider.notifier).toggle('v2');

    expect(feedback.message, 'Vous êtes hors ligne : le changement sera envoyé dès le retour du réseau.');
    expect(container.read(favoritesProvider).ids, isEmpty);
    expect(store.pending['u1'], const [FavoriteChange(vehicleId: 'v2', favorite: false)]);

    when(() => repository.removeFavorite('v2')).thenAnswer((_) async => const Success(null));
    when(() => repository.favoriteIds()).thenAnswer((_) async => const Success(<String>{}));
    network
      ..add(false)
      ..add(true);
    await pumpEventQueue();

    verify(() => repository.removeFavorite('v2')).called(2);
    expect(store.pending['u1'], isEmpty);
    expect(container.read(favoritesProvider).ids, isEmpty);
  });

  test('pending changes are replayed at start and win over the server list', () async {
    store.pending['u1'] = const [FavoriteChange(vehicleId: 'v3', favorite: true)];
    final added = Completer<Result<void>>();
    when(() => repository.addFavorite('v3')).thenAnswer((_) => added.future);
    when(() => repository.favoriteIds()).thenAnswer((_) async => const Success(<String>{}));

    final container = await start();
    expect(container.read(favoritesProvider).ids, {'v3'});

    added.complete(const Failure(offline));
    await pumpEventQueue();
    expect(container.read(favoritesProvider).ids, {'v3'});
    expect(store.pending['u1'], const [FavoriteChange(vehicleId: 'v3', favorite: true)]);
  });

  test('a queued change refused on replay is dropped', () async {
    store.pending['u1'] = const [FavoriteChange(vehicleId: 'gone', favorite: true)];
    when(() => repository.addFavorite('gone'))
        .thenAnswer((_) async => Failure(apiError('VEHICLE_NOT_FOUND', 'Véhicule introuvable.', status: 404)));

    final container = await start();

    expect(store.pending['u1'], isEmpty);
    expect(container.read(favoritesProvider).ids, isEmpty);
  });

  group('favourites list', () {
    test('shows the offline copy then the API list', () async {
      store.favorites['u1'] = [FavoriteEntry.fromJson(favoriteJson(id: 'old'))];
      when(() => repository.favorites()).thenAnswer((_) async => Success([FavoriteEntry.fromJson(favoriteJson())]));
      final container = await start();

      final list = await container.read(favoriteListProvider.future);
      await pumpEventQueue();

      expect(list.single.vehicleId, 'old');
      expect(container.read(favoriteListProvider).value!.single.vehicleId, 'v1');
      expect(store.favorites['u1']!.single.vehicleId, 'v1');
    });

    test('hides a favourite as soon as it is removed', () async {
      when(() => repository.favoriteIds()).thenAnswer((_) async => const Success({'v1'}));
      when(() => repository.favorites()).thenAnswer((_) async => Success([FavoriteEntry.fromJson(favoriteJson())]));
      final container = await start();
      container.listen(visibleFavoritesProvider, (_, _) {});
      await container.read(favoriteListProvider.future);

      await container.read(favoritesProvider.notifier).toggle('v1');

      expect(container.read(visibleFavoritesProvider).value, isEmpty);
    });
  });
}
