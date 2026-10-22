import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

/// The smallest phone the app supports (320 × 568), with the system font
/// doubled: any RenderFlex overflow fails the test.
Future<void> useSmallPhoneWithLargeText(WidgetTester tester, {double textScale = 2}) async {
  tester.view.physicalSize = const Size(320 * 2, 568 * 2);
  tester.view.devicePixelRatio = 2;
  tester.platformDispatcher.textScaleFactorTestValue = textScale;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpAndSettle();
}

/// Scrolls every scrollable to its end, so that each section is laid out.
Future<void> scrollThrough(WidgetTester tester) async {
  for (final scrollable in find.byType(Scrollable).evaluate().toList()) {
    final state = tester.state<ScrollableState>(find.byWidget(scrollable.widget));
    state.position.jumpTo(state.position.maxScrollExtent);
    await tester.pumpAndSettle();
  }
}
