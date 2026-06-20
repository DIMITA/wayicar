import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/shared/widgets/cp_banner.dart';

void main() {
  testWidgets('CpBanner shows title + chevron', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: CpBanner(
            icon: Icons.verified,
            title: 'Hôte Vérifié',
            subtitle: 'Votre profil est complet et visible',
          ),
        ),
      ),
    );
    expect(find.text('Hôte Vérifié'), findsOneWidget);
    expect(find.byIcon(Icons.chevron_right), findsOneWidget);
  });
}
