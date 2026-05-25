import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_test/hive_test.dart';
import 'package:hive/hive.dart';
import 'package:carpool_mobile/features/listing/domain/listing_draft.dart';
import 'package:carpool_mobile/features/listing/presentation/listing_step5_pricing_screen.dart';

void main() {
  setUp(() async {
    await setUpTestHive();
    if (!Hive.isAdapterRegistered(1)) Hive.registerAdapter(ListingDraftAdapter());
    await Hive.openBox<ListingDraft>('listing_draft');
  });

  tearDown(() async {
    await tearDownTestHive();
  });

  testWidgets('driver price field hidden when driver switch is OFF', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(child: MaterialApp(home: ListingStep5PricingScreen())),
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('driver-price-field')), findsNothing);
  });

  testWidgets('driver price field revealed when driver switch is ON', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(child: MaterialApp(home: ListingStep5PricingScreen())),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('driver-switch')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('driver-price-field')), findsOneWidget);
  });
}
