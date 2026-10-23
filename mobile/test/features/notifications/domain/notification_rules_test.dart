import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/notifications/domain/notification_models.dart';
import 'package:wayicar/features/notifications/domain/notification_rules.dart';

import '../notification_fixtures.dart';

void main() {
  group('AppNotification.fromJson', () {
    test('reads a notification of the centre', () {
      final notification = AppNotification.fromJson(notificationJson(priority: 'CRITICAL'));
      expect(notification.category, NotificationCategory.bookings);
      expect(notification.priority, NotificationPriority.critical);
      expect(notification.link, const NotificationLink(type: 'BOOKING', id: 'b1'));
      expect(notification.read, isFalse);
      expect(notification.isPinned, isTrue);
      expect(notification.raw['id'], 'n1');
    });

    test('tolerates an unknown category or a missing link', () {
      final notification = AppNotification.fromJson(notificationJson(category: 'NOUVELLE', link: null));
      expect(notification.category, NotificationCategory.service);
      expect(notification.link, isNull);
    });

    test('a read critical alert is no longer pinned and can be archived', () {
      final notification = AppNotification.fromJson(notificationJson(priority: 'CRITICAL', read: true, status: 'READ'));
      expect(notification.isPinned, isFalse);
      expect(notification.canHide, isTrue);
      expect(AppNotification.fromJson(notificationJson(priority: 'CRITICAL')).canHide, isFalse);
    });
  });

  group('NotificationPreferences.fromJson', () {
    test('reads channels, categories and the mandatory ones', () {
      final prefs = NotificationPreferences.fromJson(
        preferencesJson(channels: const {'PUSH': true, 'EMAIL': false, 'SMS': true}, version: 3, status: 'CUSTOM'),
      );
      expect(prefs.channels[NotificationChannel.email], isFalse);
      expect(prefs.categories[NotificationCategory.marketing], isFalse);
      expect(prefs.isMandatory(NotificationCategory.payments), isTrue);
      expect(prefs.isMandatory(NotificationCategory.bookings), isFalse);
      expect(prefs.version, 3);
      expect(prefs.isDefault, isFalse);
      expect(prefs.quietHours, isNull);
    });

    test('lists the categories in the order of the screen', () {
      final prefs = NotificationPreferences.fromJson(preferencesJson());
      expect(prefs.editableCategories.first, NotificationCategory.bookings);
      expect(prefs.editableCategories, isNot(contains(NotificationCategory.service)));
    });

    test('reads the quiet hours', () {
      final prefs = NotificationPreferences.fromJson(preferencesJson(quietHours: const {'start': '22:00', 'end': '07:00'}));
      expect(prefs.quietHours, const QuietHours(start: '22:00', end: '07:00'));
      expect(prefs.quietHours!.label, 'De 22:00 à 07:00');
    });
  });

  group('relativeTime', () {
    test('says when a notification arrived, in French', () {
      final now = notificationsNow.toLocal();
      expect(relativeTime(now.subtract(const Duration(seconds: 20)), now), 'À l’instant');
      expect(relativeTime(now.subtract(const Duration(minutes: 5)), now), 'Il y a 5 min');
      expect(relativeTime(now.subtract(const Duration(hours: 3)), now), 'Il y a 3 h');
      expect(relativeTime(DateTime(now.year, now.month, now.day - 1, 9), now), 'Hier');
      expect(relativeTime(DateTime(2026, 10, 2, 9), now), '2 oct.');
      expect(relativeTime(DateTime(2025, 12, 31, 9), now), '31 déc. 2025');
    });
  });

  group('routeForLink', () {
    test('opens the screen of the business context', () {
      expect(routeForLink(const NotificationLink(type: 'BOOKING', id: 'b1')), AppRoutes.booking('b1'));
      expect(routeForLink(const NotificationLink(type: 'VEHICLE', id: 'v1')), AppRoutes.vehicle('v1'));
      expect(routeForLink(const NotificationLink(type: 'KYC', id: 'u1')), AppRoutes.kyc);
      expect(routeForLink(const NotificationLink(type: 'PAYOUT', id: 'p1')), AppRoutes.payout('p1'));
      expect(routeForLink(const NotificationLink(type: 'CONTRACT', id: 'd1')), AppRoutes.contractDocument('d1'));
      expect(routeForLink(const NotificationLink(type: 'DISPUTE', id: 'l1')), AppRoutes.dispute('l1'));
    });

    test('stays in the centre for a message without a screen', () {
      expect(routeForLink(const NotificationLink(type: 'CAMPAIGN', id: 'c1')), isNull);
      expect(routeForLink(null), isNull);
    });
  });

  test('every category has a French label', () {
    expect(NotificationCategory.inspections.label, 'États des lieux');
    expect(NotificationCategory.vehicles.label, 'Annonces');
    for (final category in NotificationCategory.values) {
      expect(category.label, isNotEmpty);
    }
  });

  test('unread badge caps at 99+', () {
    expect(badgeLabel(0), isNull);
    expect(badgeLabel(7), '7');
    expect(badgeLabel(120), '99+');
  });
}
