import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_chip.dart';

void main() {
  testWidgets('CpChip uppercases its label', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: CpChip(label: '1 Actif')),
      ),
    );
    expect(find.text('1 ACTIF'), findsOneWidget);
  });
}
