import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_stat_card.dart';

void main() {
  testWidgets('CpStatCard shows label and value', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: CpStatCard(
            label: 'Revenus ce mois',
            value: '125 000 FCFA',
            decoIcon: Icons.payments,
          ),
        ),
      ),
    );
    expect(find.text('REVENUS CE MOIS'), findsOneWidget,);
    expect(find.text('125 000 FCFA'), findsOneWidget);
  });
}
