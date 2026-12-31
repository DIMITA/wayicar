import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/search/domain/recommendation.dart';
import 'package:wayicar/features/search/domain/search_results.dart';
import 'package:wayicar/features/search/presentation/screens/recommendations_screen.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';
import '../../search_fakes.dart';
import '../../search_fixtures.dart';
import '../../search_screen_harness.dart';

void main() {
  setUpAll(() {
    registerSearchFallbacks();
    registerFallbacks();
  });

  late SearchHarness harness;

  setUp(() {
    harness = SearchHarness();
    when(harness.repository.recommendations).thenAnswer((_) async => Success([
          Recommendation(explanation: 'Proche de vos favoris.', vehicle: VehicleResult.fromJson(resultJson(id: 'v1'))),
        ]));
  });

  Future<void> search(WidgetTester tester, String text, Map<String, dynamic> criteria, [List<String> ignored = const []]) async {
    when(() => harness.repository.interpret(text)).thenAnswer(
        (_) async => Success(InterpretedSearch.fromJson({'criteria': criteria, 'ignored': ignored})));
    await tester.enterText(find.byType(TextField), text);
    await tester.tap(find.text('Rechercher'));
    await tester.pumpAndSettle();
  }

  testWidgets('a sentence becomes a search', (tester) async {
    harness.answerSearch(threeResults());
    await harness.pump(tester, const RecommendationsScreen(), stubs: [AppRoutes.searchResults]);
    await search(tester, 'suv cotonou', {'city': 'Cotonou', 'categories': ['SUV']});
    final criteria = harness.lastSearch();
    expect(criteria.city, 'Cotonou');
    expect(criteria.filters.categories, {'SUV'});
    expect(find.text(stubFor(AppRoutes.searchResults)), findsOneWidget);
  });

  testWidgets('without a city, asks for one', (tester) async {
    await harness.pump(tester, const RecommendationsScreen());
    await search(tester, 'suv', {'categories': ['SUV']});
    expect(find.textContaining('Précisez une ville'), findsOneWidget);
  });

  testWidgets('a suggestion gives its reason and can be refused', (tester) async {
    when(() => harness.repository.dismissRecommendation('v1')).thenAnswer((_) async => const Success(null));
    await harness.pump(tester, const RecommendationsScreen());
    expect(find.text('Proche de vos favoris.'), findsOneWidget);
    await tester.ensureVisible(find.text('Ne plus proposer'));
    await tester.tap(find.text('Ne plus proposer'));
    await tester.pumpAndSettle();
    verify(() => harness.repository.dismissRecommendation('v1')).called(1);
  });

  testWidgets('a visitor searches but gets no suggestion', (tester) async {
    await harness.pump(tester, const RecommendationsScreen(), signedIn: false);
    expect(find.text('Rechercher'), findsOneWidget);
    expect(find.text('Se connecter'), findsOneWidget);
    verifyNever(harness.repository.recommendations);
  });
}
