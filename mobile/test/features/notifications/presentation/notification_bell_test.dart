import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/notifications/presentation/notification_controllers.dart';
import 'package:wayicar/features/notifications/presentation/widgets/notification_widgets.dart';

import '../../../helpers/pump_app.dart';

void main() {
  for (final (count, label) in [
    (0, 'Notifications'),
    (1, 'Notifications, 1 non lue'),
    (3, 'Notifications, 3 non lues'),
  ]) {
    testWidgets('$count unread is announced « $label »', (tester) async {
      await pumpScreen(tester, const Scaffold(body: NotificationBell()), signedIn: true, overrides: [
        unreadCountProvider.overrideWithBuild((_, _) => count),
      ]);
      expect(find.byTooltip(label), findsOneWidget);
      expect(find.bySemanticsLabel(label), findsOneWidget);
      expect(find.bySemanticsLabel(RegExp('^Notifications')), findsOneWidget);
    });
  }
}
