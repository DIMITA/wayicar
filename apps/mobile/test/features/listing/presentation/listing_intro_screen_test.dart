import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_test/hive_test.dart';
import 'package:hive/hive.dart';
import 'package:carpool_mobile/features/listing/domain/listing_draft.dart';
import 'package:carpool_mobile/features/listing/presentation/listing_intro_screen.dart';

void main() {
  setUp(() async {
    await setUpTestHive();
    if (!Hive.isAdapterRegistered(1)) Hive.registerAdapter(ListingDraftAdapter());
    await Hive.openBox<ListingDraft>('listing_draft');
  });

  tearDown(() async {
    await tearDownTestHive();
  });

  testWidgets('shows "Démarrer" when no draft exists', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(child: MaterialApp(home: ListingIntroScreen())),
    );
    await tester.pumpAndSettle();
    expect(find.text('Démarrer'), findsOneWidget);
    expect(find.text('Reprendre le brouillon'), findsNothing);
  });

  testWidgets('shows "Reprendre" + "Recommencer" when a draft exists', (tester) async {
    final box = Hive.box<ListingDraft>('listing_draft');
    await box.put('current', ListingDraft.empty()..make = 'Toyota');

    await tester.pumpWidget(
      const ProviderScope(child: MaterialApp(home: ListingIntroScreen())),
    );
    await tester.pumpAndSettle();
    expect(find.text('Reprendre le brouillon'), findsOneWidget);
    expect(find.text('Recommencer à zéro'), findsOneWidget);
  });
}
