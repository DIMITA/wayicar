import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_rating.dart';

Widget _wrap(Widget w) =>
    MaterialApp(home: Scaffold(body: Center(child: w)));

void main() {
  group('CpRating', () {
    testWidgets('value=null renders "Nouveau" badge', (tester) async {
      await tester.pumpWidget(_wrap(const CpRating(value: null)));
      await tester.pumpAndSettle();

      expect(find.text('Nouveau'), findsOneWidget);
      // No star icon when null
      expect(find.byIcon(Icons.star_rounded), findsNothing);
    });

    testWidgets('value=4.9 renders star + "4.9"', (tester) async {
      await tester.pumpWidget(_wrap(const CpRating(value: 4.9)));
      await tester.pumpAndSettle();

      expect(find.byIcon(Icons.star_rounded), findsOneWidget);
      expect(find.text('4.9'), findsOneWidget);
      expect(find.text('Nouveau'), findsNothing);
    });

    testWidgets('value=5.0 renders "5" (integer format)', (tester) async {
      await tester.pumpWidget(_wrap(const CpRating(value: 5.0)));
      await tester.pumpAndSettle();

      expect(find.text('5'), findsOneWidget);
    });

    testWidgets('count is shown in parens when provided', (tester) async {
      await tester.pumpWidget(_wrap(const CpRating(value: 4.7, count: 31)));
      await tester.pumpAndSettle();

      expect(find.text('4.7'), findsOneWidget);
      expect(find.text('(31)'), findsOneWidget);
    });

    testWidgets('count is omitted when not provided', (tester) async {
      await tester.pumpWidget(_wrap(const CpRating(value: 4.7)));
      await tester.pumpAndSettle();

      expect(find.text('4.7'), findsOneWidget);
      // No parenthetical count text
      expect(find.textContaining('('), findsNothing);
    });

    testWidgets('value=null renders badge — no star, no "(count)"',
        (tester) async {
      await tester.pumpWidget(
        _wrap(const CpRating(value: null, count: 10)),
      );
      await tester.pumpAndSettle();

      // count is ignored in badge mode
      expect(find.text('Nouveau'), findsOneWidget);
      expect(find.byIcon(Icons.star_rounded), findsNothing);
    });
  });
}
