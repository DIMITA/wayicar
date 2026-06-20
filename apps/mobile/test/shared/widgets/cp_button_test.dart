import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_button.dart';

void main() {
  testWidgets('CpButton shows label + icon, fires onPressed', (tester) async {
    var n = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: CpButton(
            label: 'Ajouter un véhicule',
            icon: Icons.add_circle,
            onPressed: () => n++,
          ),
        ),
      ),
    );
    expect(find.text('Ajouter un véhicule'), findsOneWidget);
    expect(find.byIcon(Icons.add_circle), findsOneWidget);
    await tester.tap(find.text('Ajouter un véhicule'));
    expect(n, 1);
  });

  testWidgets('CpIconButton fires onPressed', (tester) async {
    var n = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: CpIconButton(icon: Icons.check, onPressed: () => n++),
        ),
      ),
    );
    await tester.tap(find.byIcon(Icons.check));
    expect(n, 1);
  });
}
