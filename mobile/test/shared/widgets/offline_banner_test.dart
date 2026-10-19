import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/offline_banner.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('shows the banner when offline', (tester) async {
    await pumpWidgetInApp(
      tester,
      const SizedBox(height: 300, child: OfflineBanner(child: Text('contenu'))),
      online: false,
    );
    await tester.pump();

    expect(find.text(OfflineBanner.message), findsOneWidget);
    expect(find.text('contenu'), findsOneWidget);
  });

  testWidgets('hides the banner when online', (tester) async {
    await pumpWidgetInApp(
      tester,
      const SizedBox(height: 300, child: OfflineBanner(child: Text('contenu'))),
    );
    await tester.pump();

    expect(find.text(OfflineBanner.message), findsNothing);
  });
}
