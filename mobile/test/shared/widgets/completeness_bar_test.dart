import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/shared/widgets/completeness_bar.dart';

import '../../helpers/pump_app.dart';

void main() {
  testWidgets('shows the completeness as text and as a bar', (tester) async {
    await pumpWidgetInApp(tester, const CompletenessBar(percent: 60));

    expect(find.text('Profil complété à 60 %'), findsOneWidget);
    final bar = tester.widget<LinearProgressIndicator>(find.byType(LinearProgressIndicator));
    expect(bar.value, 0.6);
  });
}
