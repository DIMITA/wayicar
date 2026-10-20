import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/settings/data/settings_providers.dart';
import 'package:wayicar/features/settings/domain/user_settings.dart';
import 'package:wayicar/features/search/data/search_local_store.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/search/presentation/compare_controller.dart';
import 'package:wayicar/features/search/presentation/saved_searches_controller.dart';
import 'package:wayicar/features/search/presentation/search_locator.dart';
import 'package:wayicar/features/search/presentation/search_results_controller.dart';

import '../../../helpers/fixtures.dart';
import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';
import '../search_fakes.dart';

void main() {
  setUpAll(() {
    registerSearchFallbacks();
    registerFallbacks();
  });

  late MockSearchRepository repository;
  late MemorySearchLocalStore store;
  late FakePositionService position;
  late MockSettingsRepository settings;

  setUp(() {
    repository = emptySearchRepository();
    store = MemorySearchLocalStore();
    position = FakePositionService();
    settings = MockSettingsRepository();
    when(() => settings.fetch()).thenAnswer((_) async => Success(UserSettings.fromJson(settingsJson())));
    when(() => settings.update(any())).thenAnswer(
      (invocation) async => Success(invocation.positionalArguments.first as UserSettings),
    );
  });

  ProviderContainer start({bool signedIn = false}) => makeContainer(
        signedIn: signedIn,
        overrides: [
          ...searchOverrides(repository: repository, store: store, position: position),
          settingsRepositoryProvider.overrideWithValue(settings),
        ],
      );

  group('comparison list', () {
    test('adds up to four vehicles, kept on the phone', () {
      final container = start();
      final compare = container.read(compareProvider.notifier);

      for (final id in ['a', 'b', 'c', 'd']) {
        expect(compare.add(id), CompareAddOutcome.added);
      }

      expect(compare.add('a'), CompareAddOutcome.alreadyAdded);
      expect(compare.add('e'), CompareAddOutcome.limitReached);
      expect(container.read(compareProvider), ['a', 'b', 'c', 'd']);
      expect(store.compareIds, ['a', 'b', 'c', 'd']);
    });

    test('starts from the saved list, removes and toggles', () {
      store.compareIds = ['a', 'b'];
      final container = start();
      final compare = container.read(compareProvider.notifier);

      compare.remove('a');
      expect(container.read(compareProvider), ['b']);
      expect(compare.toggle('b'), CompareAddOutcome.removed);
      expect(container.read(compareProvider), isEmpty);
    });
  });

  group('saved searches and history', () {
    const criteria = SearchCriteria(city: 'Cotonou');
    final saved = SavedSearch(id: 's1', name: 'SUV', criteria: criteria, createdAt: DateTime.utc(2026));

    test('a visitor has none and nothing is asked', () async {
      final container = start();

      expect(await container.read(savedSearchesProvider.future), isEmpty);
      expect(await container.read(searchHistoryProvider.future), isEmpty);
      verifyNever(() => repository.savedSearches());
      verifyNever(() => repository.history());
    });

    test('saving adds the search at the top, deleting removes it', () async {
      when(() => repository.saveSearch('SUV', criteria)).thenAnswer((_) async => Success(saved));
      when(() => repository.deleteSavedSearch('s1')).thenAnswer((_) async => const Success(null));
      final container = start(signedIn: true);
      await container.read(savedSearchesProvider.future);

      expect(await container.read(savedSearchesProvider.notifier).save('SUV', criteria), isNull);
      expect(container.read(savedSearchesProvider).value, [saved]);
      expect(await container.read(savedSearchesProvider.notifier).delete('s1'), isNull);
      expect(container.read(savedSearchesProvider).value, isEmpty);
    });

    test('a refused save returns the API message', () async {
      when(() => repository.saveSearch(any(), any())).thenAnswer(
        (_) async => Failure(apiError('SAVED_SEARCHES_LIMIT_REACHED', 'Vous avez atteint la limite.')),
      );
      final container = start(signedIn: true);
      await container.read(savedSearchesProvider.future);

      final failure = await container.read(savedSearchesProvider.notifier).save('SUV', criteria);

      expect(failure?.message, 'Vous avez atteint la limite.');
    });

    test('the history can be cleared', () async {
      when(() => repository.history()).thenAnswer((_) async => Success([
            SearchHistoryEntry(id: 'h1', criteria: criteria, searchedAt: DateTime.utc(2026)),
          ]));
      when(() => repository.clearHistory()).thenAnswer((_) async => const Success(null));
      final container = start(signedIn: true);

      expect(await container.read(searchHistoryProvider.future), hasLength(1));
      await container.read(searchHistoryProvider.notifier).clear();
      expect(container.read(searchHistoryProvider).value, isEmpty);
    });
  });

  test('a signed-in search refreshes the recent searches recorded by the API', () async {
    final container = start(signedIn: true);
    await container.read(searchHistoryProvider.future);

    await container.read(searchResultsProvider.notifier).search(const SearchCriteria(city: 'Cotonou'));
    await container.read(searchHistoryProvider.future);

    verify(() => repository.history()).called(2);
  });

  group('« Autour de moi »', () {
    test('a visitor gives consent once, on this phone', () async {
      final container = start();
      final locator = container.read(searchLocatorProvider);

      expect(await locator.locate(), isA<NeedsLocationConsent>());
      expect(position.calls, 0);

      await locator.giveConsent();
      final located = await locator.locate();

      expect((located as Located).point, const GeoPoint(6.3654, 2.4183));
      expect(store.locationConsent, isTrue);
    });

    test('a signed-in user follows the gpsAllowed setting of the account', () async {
      final container = start(signedIn: true);
      final locator = container.read(searchLocatorProvider);

      expect(await locator.locate(), isA<NeedsLocationConsent>());

      expect(await locator.giveConsent(), isNull);
      final sent = verify(() => settings.update(captureAny())).captured.single as UserSettings;
      expect(sent.gpsAllowed, isTrue);
      expect(await locator.locate(), isA<Located>());
    });

    test('a refused permission explains how to search by city', () async {
      store.locationConsent = true;
      position.error = 'Autorisez l’accès à votre position, ou saisissez une ville.';
      final container = start();

      final outcome = await container.read(searchLocatorProvider).locate();

      expect((outcome as LocationFailed).message, 'Autorisez l’accès à votre position, ou saisissez une ville.');
    });
  });
}
