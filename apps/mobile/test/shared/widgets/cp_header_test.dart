import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_header.dart';

Widget _wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets('CpHeader renders title text', (tester) async {
    await tester.pumpWidget(_wrap(const CpHeader(title: 'Mes annonces')));
    await tester.pumpAndSettle();
    expect(find.text('Mes annonces'), findsOneWidget);
  });

  testWidgets('CpHeader renders subtitle when provided', (tester) async {
    await tester.pumpWidget(
      _wrap(const CpHeader(title: 'Mes annonces', subtitle: '3 annonces')),
    );
    await tester.pumpAndSettle();
    expect(find.text('Mes annonces'), findsOneWidget);
    expect(find.text('3 annonces'), findsOneWidget);
  });

  testWidgets('CpHeader renders leading and trailing widgets', (tester) async {
    await tester.pumpWidget(
      _wrap(
        CpHeader(
          title: 'Détail',
          leading: const BackButton(key: Key('back')),
          trailing: const Icon(Icons.notifications, key: Key('bell')),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('back')), findsOneWidget);
    expect(find.byKey(const Key('bell')), findsOneWidget);
  });

  testWidgets('CpHeader without subtitle does not crash', (tester) async {
    await tester.pumpWidget(_wrap(const CpHeader(title: 'Hello')));
    await tester.pumpAndSettle();
    expect(find.text('Hello'), findsOneWidget);
  });
}
