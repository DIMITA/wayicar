/// 23 October 2026, 10:00 UTC.
final notificationsNow = DateTime.utc(2026, 10, 23, 10);

Map<String, dynamic> notificationJson({
  String id = 'n1',
  String category = 'BOOKINGS',
  String priority = 'HIGH',
  String title = 'Demande acceptée',
  String body = 'Bonjour Awa, le propriétaire a accepté votre demande WAY-1234 pour Toyota Corolla.',
  Map<String, dynamic>? link = const {'type': 'BOOKING', 'id': 'b1'},
  String status = 'UNREAD',
  bool read = false,
  DateTime? createdAt,
}) => {
  'id': id,
  'category': category,
  'priority': priority,
  'title': title,
  'body': body,
  'link': link,
  'status': status,
  'read': read,
  'readAt': read ? notificationsNow.toIso8601String() : null,
  'archivedAt': status == 'ARCHIVED' ? notificationsNow.toIso8601String() : null,
  'createdAt': (createdAt ?? notificationsNow.subtract(const Duration(minutes: 5))).toIso8601String(),
};

Map<String, dynamic> inboxJson(
  List<Map<String, dynamic>> items, {
  int? total,
  int page = 1,
  int pageSize = 20,
  int? unreadCount,
}) => {
  'items': items,
  'total': total ?? items.length,
  'page': page,
  'pageSize': pageSize,
  'unreadCount': unreadCount ?? items.where((item) => item['read'] != true).length,
};

Map<String, dynamic> preferencesJson({
  Map<String, bool> channels = const {'PUSH': true, 'EMAIL': true, 'SMS': true},
  Map<String, bool>? categories,
  Map<String, String>? quietHours,
  String status = 'DEFAULT',
  int version = 0,
}) => {
  'channels': channels,
  'categories':
      categories ??
      {
        'BOOKINGS': true,
        'PAYMENTS': true,
        'KYC': true,
        'CONTRACTS': true,
        'INSPECTIONS': true,
        'DISPUTES': true,
        'MESSAGES': true,
        'VEHICLES': true,
        'SECURITY': true,
        'MARKETING': false,
      },
  'language': 'fr',
  'quietHours': quietHours,
  'status': status,
  'version': version,
  'updatedAt': null,
  'timezone': 'Africa/Porto-Novo',
  'languages': ['fr'],
  'mandatoryCategories': ['PAYMENTS', 'CONTRACTS', 'SECURITY'],
};
