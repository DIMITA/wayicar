import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/config/public_config.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/notifications/domain/notification_models.dart';
import 'package:wayicar/features/notifications/domain/notification_rules.dart';

void main() {
  test('a closed feature is hidden, an unknown one stays visible', () {
    final config = PublicConfig.fromJson(const {
      'features': {'referrals': false, 'fleet': true},
    });
    expect(config.isOpen('referrals'), isFalse);
    expect(config.isOpen('fleet'), isTrue);
    expect(config.isOpen('new'), isTrue);
  });

  test('a report and an invitation lead to their screens', () {
    expect(routeForLink(const NotificationLink(type: 'REPORT', id: 'r1')), AppRoutes.ownerReports);
    expect(routeForLink(const NotificationLink(type: 'INVITATION', id: 'i1')), AppRoutes.invitations);
  });
}
