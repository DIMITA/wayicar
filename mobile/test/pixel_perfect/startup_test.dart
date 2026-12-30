import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/startup/presentation/startup_screen.dart';

import 'support/capture.dart';

void main() {
  testWidgets('01 · Démarrage', (tester) async {
    await captureScreen(tester, name: '01-demarrage', screen: const StartupScreen(), canPop: false);
  });
}
