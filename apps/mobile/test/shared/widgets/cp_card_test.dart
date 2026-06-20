import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_card.dart';

Widget _wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets('CpCard renders its child', (tester) async {
    await tester.pumpWidget(
      _wrap(const CpCard(child: Text('hello'))),
    );
    expect(find.text('hello'), findsOneWidget);
  });

  testWidgets('CpCard onTap fires', (tester) async {
    var tapped = false;
    await tester.pumpWidget(
      _wrap(
        CpCard(
          onTap: () => tapped = true,
          child: const Text('x'),
        ),
      ),
    );
    await tester.tap(find.text('x'));
    expect(tapped, isTrue);
  });

  testWidgets('CpCard with dashed border', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const CpCard(
          dashed: true,
          child: Text('dashed'),
        ),
      ),
    );
    expect(find.text('dashed'), findsOneWidget);
  });

  testWidgets('CpCard with brutalist shadow', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const CpCard(
          brutalist: true,
          child: Text('brutalist'),
        ),
      ),
    );
    expect(find.text('brutalist'), findsOneWidget);
  });

  testWidgets('CpCard with custom color', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const CpCard(
          color: Colors.red,
          child: Text('colored'),
        ),
      ),
    );
    expect(find.text('colored'), findsOneWidget);
  });

  testWidgets('CpCard with custom padding', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const CpCard(
          padding: EdgeInsets.all(32),
          child: Text('padded'),
        ),
      ),
    );
    expect(find.text('padded'), findsOneWidget);
  });
}
