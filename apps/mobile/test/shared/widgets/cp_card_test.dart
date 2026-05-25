import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_card.dart';

Widget _wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets('CpCard renders its child', (tester) async {
    await tester.pumpWidget(
      _wrap(const CpCard(child: Text('hello card'))),
    );
    await tester.pumpAndSettle();
    expect(find.text('hello card'), findsOneWidget);
  });

  testWidgets('CpCard with padding renders child', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const CpCard(
          padding: EdgeInsets.all(16),
          child: Text('padded'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('padded'), findsOneWidget);
  });

  testWidgets('CpCard with onTap is tappable', (tester) async {
    var tapped = false;
    await tester.pumpWidget(
      _wrap(
        CpCard(
          onTap: () => tapped = true,
          child: const Text('tap me'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('tap me'));
    expect(tapped, isTrue);
  });

  testWidgets('CpCard without onTap renders without InkWell', (tester) async {
    await tester.pumpWidget(
      _wrap(const CpCard(child: Text('no tap'))),
    );
    await tester.pumpAndSettle();
    expect(find.byType(InkWell), findsNothing);
  });
}
