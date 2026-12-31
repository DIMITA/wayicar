import '../../../core/router/app_routes.dart';
import 'notification_models.dart';

const _months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/// « Il y a 5 min », « Hier », « 2 oct. » : when a notification arrived.
String relativeTime(DateTime instant, DateTime now) {
  final local = instant.toLocal();
  final elapsed = now.difference(local);
  if (elapsed.inMinutes < 1) return 'À l’instant';
  if (elapsed.inHours < 1) return 'Il y a ${elapsed.inMinutes} min';
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(local.year, local.month, local.day);
  if (day == today) return 'Il y a ${elapsed.inHours} h';
  if (today.difference(day).inDays == 1) return 'Hier';
  final date = '${local.day} ${_months[local.month - 1]}';
  return local.year == now.year ? date : '$date ${local.year}';
}

/// The screen of the business context, or null: the message reads in full
/// in the centre.
String? routeForLink(NotificationLink? link) => switch (link?.type) {
  'BOOKING' => AppRoutes.booking(link!.id),
  'VEHICLE' => AppRoutes.vehicle(link!.id),
  'KYC' => AppRoutes.kyc,
  'PAYOUT' => AppRoutes.payout(link!.id),
  'WALLET' => AppRoutes.wallet,
  'CONVERSATION' => AppRoutes.conversation(link!.id),
  'CONTRACT' => AppRoutes.contractDocument(link!.id),
  'DISPUTE' => AppRoutes.dispute(link!.id),
  'REPORT' => AppRoutes.ownerReports,
  'INVITATION' => AppRoutes.invitations,
  _ => null,
};

/// Text of the unread badge: none at 0, « 99+ » beyond.
String? badgeLabel(int unread) => switch (unread) {
  <= 0 => null,
  > 99 => '99+',
  _ => '$unread',
};

/// Filters of the centre: everything, unread, one category, the archive.
enum InboxView { all, unread, archived }

class InboxFilter {
  const InboxFilter({this.view = InboxView.all, this.category});

  final InboxView view;
  final NotificationCategory? category;

  String get key => '${view.name}:${category?.apiName ?? '*'}';

  Map<String, dynamic> get query => {
    if (view == InboxView.archived) 'view': 'archived',
    if (view == InboxView.unread) 'unread': true,
    'category': ?category?.apiName,
  };

  @override
  bool operator ==(Object other) => other is InboxFilter && other.view == view && other.category == category;

  @override
  int get hashCode => Object.hash(view, category);
}

/// Categories offered as filters in the centre.
const inboxCategories = [
  NotificationCategory.bookings,
  NotificationCategory.payments,
  NotificationCategory.contracts,
  NotificationCategory.inspections,
  NotificationCategory.kyc,
  NotificationCategory.disputes,
  NotificationCategory.vehicles,
  NotificationCategory.security,
];
