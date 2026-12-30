import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/startup/presentation/startup_screen.dart';

void main() {
  testWidgets('says who the app is and that it is loading', (tester) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(const StartupApp());

    expect(find.bySemanticsLabel('Wayicar'), findsOneWidget);
    expect(find.text('Allez plus loin, en toute confiance.'), findsOneWidget);
    expect(find.bySemanticsLabel('Chargement'), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('fits a small phone with large text', (tester) async {
    tester.view
      ..physicalSize = const Size(320, 480)
      ..devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 2;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearAllTestValues);

    await tester.pumpWidget(const StartupApp());

    expect(tester.takeException(), isNull);
  });
}
