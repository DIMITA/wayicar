import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_status_chip.dart';

Widget _wrap(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets('CpStatusChip approved shows Publiée', (tester) async {
    await tester.pumpWidget(_wrap(const CpStatusChip(status: 'approved')));
    await tester.pumpAndSettle();
    expect(find.text('Publiée'), findsOneWidget);
  });

  testWidgets('CpStatusChip pending shows En attente', (tester) async {
    await tester.pumpWidget(_wrap(const CpStatusChip(status: 'pending')));
    await tester.pumpAndSettle();
    expect(find.text('En attente'), findsOneWidget);
  });

  testWidgets('CpStatusChip rejected shows Refusée', (tester) async {
    await tester.pumpWidget(_wrap(const CpStatusChip(status: 'rejected')));
    await tester.pumpAndSettle();
    expect(find.text('Refusée'), findsOneWidget);
  });

  testWidgets('CpStatusChip unknown status shows raw string', (tester) async {
    await tester.pumpWidget(_wrap(const CpStatusChip(status: 'archived')));
    await tester.pumpAndSettle();
    expect(find.text('archived'), findsOneWidget);
  });
}
