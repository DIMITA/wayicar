import 'package:flutter/foundation.dart';

DateTime? _instant(Object? value) => value == null ? null : DateTime.tryParse(value.toString());

final _epoch = DateTime.fromMillisecondsSinceEpoch(0, isUtc: true);

Map<String, dynamic> _map(Object? value) => value is Map<String, dynamic> ? value : const {};

/// MFC-09B §4, MFC-09D §4, plus the listings (D-059). In the order of the
/// preferences screen.
enum NotificationCategory {
  bookings('BOOKINGS', 'Réservations'),
  payments('PAYMENTS', 'Paiements'),
  contracts('CONTRACTS', 'Contrats'),
  inspections('INSPECTIONS', 'États des lieux'),
  kyc('KYC', 'Vérification d’identité'),
  disputes('DISPUTES', 'Litiges'),
  messages('MESSAGES', 'Messagerie'),
  vehicles('VEHICLES', 'Annonces'),
  reviews('REVIEWS', 'Avis'),
  security('SECURITY', 'Sécurité'),
  marketing('MARKETING', 'Offres et nouveautés'),
  service('SERVICE', 'Informations Wayicar');

  const NotificationCategory(this.apiName, this.label);

  final String apiName;
  final String label;

  /// An unknown category reads as a service message: shown, never hidden.
  static NotificationCategory fromApi(Object? value) =>
      values.firstWhere((category) => category.apiName == value, orElse: () => service);
}

enum NotificationPriority {
  critical('CRITICAL'),
  high('HIGH'),
  normal('NORMAL'),
  low('LOW');

  const NotificationPriority(this.apiName);

  final String apiName;

  static NotificationPriority fromApi(Object? value) =>
      values.firstWhere((priority) => priority.apiName == value, orElse: () => normal);
}

enum NotificationChannel {
  push('PUSH', 'Notifications push', 'Sur ce téléphone, en temps réel.'),
  sms('SMS', 'SMS', 'Pour les alertes importantes, même sans Internet.'),
  email('EMAIL', 'E-mail', 'Confirmations, reçus et contrats.');

  const NotificationChannel(this.apiName, this.label, this.hint);

  final String apiName;
  final String label;
  final String hint;
}

/// The screen a notification opens (MFC-09D « accès au contexte »).
@immutable
class NotificationLink {
  const NotificationLink({required this.type, required this.id});

  static NotificationLink? fromJson(Object? json) {
    final map = _map(json);
    final type = map['type'];
    final id = map['id'];
    return type is String && id is String ? NotificationLink(type: type, id: id) : null;
  }

  final String type;
  final String id;

  @override
  bool operator ==(Object other) => other is NotificationLink && other.type == type && other.id == id;

  @override
  int get hashCode => Object.hash(type, id);
}

/// One notification of `GET /notifications`. [raw] feeds the offline copy.
@immutable
class AppNotification {
  const AppNotification({
    required this.raw,
    required this.id,
    required this.category,
    required this.priority,
    required this.title,
    required this.body,
    required this.link,
    required this.read,
    required this.archived,
    required this.createdAt,
  });

  factory AppNotification.fromJson(Map<String, dynamic> json) => AppNotification(
    raw: json,
    id: json['id']?.toString() ?? '',
    category: NotificationCategory.fromApi(json['category']),
    priority: NotificationPriority.fromApi(json['priority']),
    title: json['title']?.toString() ?? '',
    body: json['body']?.toString() ?? '',
    link: NotificationLink.fromJson(json['link']),
    read: json['read'] == true,
    archived: json['status'] == 'ARCHIVED',
    createdAt: _instant(json['createdAt']) ?? _epoch,
  );

  final Map<String, dynamic> raw;
  final String id;
  final NotificationCategory category;
  final NotificationPriority priority;
  final String title;
  final String body;
  final NotificationLink? link;
  final bool read;
  final bool archived;
  final DateTime createdAt;

  bool get isCritical => priority == NotificationPriority.critical;

  /// MFC-09D §6: a critical alert stays at the top until it is read.
  bool get isPinned => isCritical && !read;

  /// Archiving or deleting an unread critical alert is refused by the API.
  bool get canHide => !isPinned;

  AppNotification copyWith({bool? read, bool? archived}) {
    final nextRead = read ?? this.read;
    final nextArchived = archived ?? this.archived;
    return AppNotification(
      raw: {
        ...raw,
        'read': nextRead,
        'status': nextArchived ? 'ARCHIVED' : (nextRead ? 'READ' : 'UNREAD'),
      },
      id: id,
      category: category,
      priority: priority,
      title: title,
      body: body,
      link: link,
      read: nextRead,
      archived: nextArchived,
      createdAt: createdAt,
    );
  }
}

/// Local times `HH:MM`; the range may cross midnight.
@immutable
class QuietHours {
  const QuietHours({required this.start, required this.end});

  static QuietHours? fromJson(Object? json) {
    final map = _map(json);
    final start = map['start'];
    final end = map['end'];
    return start is String && end is String ? QuietHours(start: start, end: end) : null;
  }

  final String start;
  final String end;

  String get label => 'De $start à $end';

  Map<String, String> toJson() => {'start': start, 'end': end};

  @override
  bool operator ==(Object other) => other is QuietHours && other.start == start && other.end == end;

  @override
  int get hashCode => Object.hash(start, end);
}

/// `GET /me/notification-preferences` (MFC-09B).
@immutable
class NotificationPreferences {
  const NotificationPreferences({
    required this.channels,
    required this.categories,
    required this.mandatory,
    required this.quietHours,
    required this.version,
    required this.isDefault,
  });

  factory NotificationPreferences.fromJson(Map<String, dynamic> json) {
    final channels = _map(json['channels']);
    final categories = _map(json['categories']);
    final mandatory = json['mandatoryCategories'] is List ? json['mandatoryCategories'] as List : const [];
    return NotificationPreferences(
      channels: {for (final channel in NotificationChannel.values) channel: channels[channel.apiName] != false},
      categories: {
        for (final category in NotificationCategory.values)
          if (categories.containsKey(category.apiName)) category: categories[category.apiName] == true,
      },
      mandatory: {for (final name in mandatory) NotificationCategory.fromApi(name)},
      quietHours: QuietHours.fromJson(json['quietHours']),
      version: (json['version'] as num?)?.toInt() ?? 0,
      isDefault: json['status'] != 'CUSTOM',
    );
  }

  final Map<NotificationChannel, bool> channels;
  final Map<NotificationCategory, bool> categories;
  final Set<NotificationCategory> mandatory;
  final QuietHours? quietHours;

  /// Sent back with every change: a change made meanwhile on another
  /// device is refused (`PREFERENCES_VERSION_CHANGED`).
  final int version;
  final bool isDefault;

  bool isMandatory(NotificationCategory category) => mandatory.contains(category);

  List<NotificationCategory> get editableCategories =>
      NotificationCategory.values.where(categories.containsKey).toList();
}
