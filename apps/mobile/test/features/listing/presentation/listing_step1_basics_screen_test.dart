import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_test/hive_test.dart';
import 'package:hive/hive.dart';
import 'package:carpool_mobile/features/listing/domain/listing_draft.dart';
import 'package:carpool_mobile/features/listing/presentation/listing_step1_basics_screen.dart';

void main() {
  setUp(() async {
    await setUpTestHive();
    if (!Hive.isAdapterRegistered(1)) Hive.registerAdapter(ListingDraftAdapter());
    await Hive.openBox<ListingDraft>('listing_draft');
  });

  tearDown(() async {
    await tearDownTestHive();
  });

  testWidgets('Continue button disabled until all fields filled', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(child: MaterialApp(home: ListingStep1BasicsScreen())),
    );
    await tester.pumpAndSettle();

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);

    await tester.enterText(find.byKey(const Key('make-field')), 'Toyota');
    await tester.enterText(find.byKey(const Key('model-field')), 'RAV4');
    await tester.enterText(find.byKey(const Key('year-field')), '2018');
    await tester.enterText(find.byKey(const Key('plate-field')), 'DK-1234-AA');
    await tester.enterText(find.byKey(const Key('mileage-field')), '120000');
    await tester.pump();

    final btn2 = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn2.onPressed, isNotNull);
  });

  testWidgets('rejects year out of range', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(child: MaterialApp(home: ListingStep1BasicsScreen())),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('make-field')), 'T');
    await tester.enterText(find.byKey(const Key('model-field')), 'M');
    await tester.enterText(find.byKey(const Key('year-field')), '1980');
    await tester.enterText(find.byKey(const Key('plate-field')), 'P');
    await tester.enterText(find.byKey(const Key('mileage-field')), '1');
    await tester.pump();

    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);
  });
}
