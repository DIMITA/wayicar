import 'package:flutter/foundation.dart';

import '../../../core/utils/date_formats.dart';
import '../../bookings/domain/booking_codes.dart';
import '../../bookings/domain/booking_rules.dart';

/// Whether the other person is there: « En ligne », « Vu le 13 oct. ».
@immutable
class Presence {
  const Presence(this.label, {this.isOnline = false});

  static const online = Presence('En ligne', isOnline: true);

  /// The role when the other person was never seen, or hides it.
  factory Presence.fromJson(Map<String, dynamic> counterpart, {required String role}) {
    if (counterpart['online'] == true) return online;
    final lastSeen = DateTime.tryParse(counterpart['lastSeenAt'] as String? ?? '');
    return Presence(lastSeen == null ? role : 'Vu le ${formatSeen(lastSeen.toLocal())}');
  }

  final String label;
  final bool isOnline;
}

/// The exchange about one booking (Figma 13a, 13b).
@immutable
class Conversation {
  const Conversation({
    required this.bookingId,
    required this.name,
    required this.vehicleTitle,
    required this.startAt,
    required this.endAt,
    required this.status,
    required this.context,
    required this.presence,
    this.vehiclePhotoUrl,
    this.isSupport = false,
    this.lastMessage,
    this.lastMessageAt,
    this.unreadCount = 0,
    this.isPinned = false,
    this.isArchived = false,
    this.canWrite = true,
    this.canBlock = false,
    this.isBlocked = false,
    this.canAttach = false,
    this.phone,
  });

  /// An entry of `GET /me/conversations`, or the header of a thread.
  factory Conversation.fromJson(Map<String, dynamic> json) {
    final vehicle = json['vehicle'] as Map<String, dynamic>;
    final last = json['lastMessage'] as Map<String, dynamic>?;
    final timezone = vehicle['timezone'] as String?;
    DateTime wallClockOf(String key) => bookingWallClock(DateTime.parse(json[key] as String), timezone);
    return Conversation(
      bookingId: json['bookingId'] as String,
      name: (json['counterpart'] as Map<String, dynamic>)['firstName'] as String,
      vehicleTitle: vehicle['title'] as String,
      vehiclePhotoUrl: vehicle['mainPhotoUrl'] as String?,
      startAt: wallClockOf('startAt'),
      endAt: wallClockOf('endAt'),
      status: BookingStatus.fromApi(json['status'] as String),
      context: 'Référence ${json['reference']}',
      presence: Presence.fromJson(
        json['counterpart'] as Map<String, dynamic>,
        role: json['role'] == 'OWNER' ? 'Locataire' : 'Propriétaire',
      ),
      lastMessage: last == null ? null : _excerpt(last),
      lastMessageAt: last == null ? null : DateTime.parse(last['createdAt'] as String).toLocal(),
      unreadCount: json['unreadCount'] as int? ?? 0,
      isPinned: json['pinned'] as bool? ?? false,
      isArchived: json['archived'] as bool? ?? false,
      canWrite: json['canWrite'] as bool? ?? true,
      canBlock: json['canBlock'] as bool? ?? false,
      isBlocked: json['blockedByMe'] as bool? ?? false,
      canAttach: json['contactsAllowed'] as bool? ?? false,
      phone: json['phone'] as String?,
    );
  }

  static String _excerpt(Map<String, dynamic> message) {
    final duration = (message['attachment'] as Map<String, dynamic>?)?['durationMs'];
    final text = message['body'] as String? ?? (duration == null ? 'Pièce jointe' : 'Message vocal');
    return message['isMine'] == true ? 'Vous : $text' : text;
  }

  final String bookingId;
  final String name;
  final String vehicleTitle;
  final String? vehiclePhotoUrl;

  /// Wall clock of the vehicle.
  final DateTime startAt;
  final DateTime endAt;
  final BookingStatus status;

  /// Second line of the linked booking.
  final String context;
  final Presence presence;

  /// « Wayicar Assistance » rather than a person.
  final bool isSupport;
  final String? lastMessage;
  final DateTime? lastMessageAt;
  final int unreadCount;
  final bool isPinned;
  final bool isArchived;

  /// False once the conversation is closed or one of the two blocked the other.
  final bool canWrite;
  final bool canBlock;
  final bool isBlocked;

  /// Files are allowed once the booking is paid.
  final bool canAttach;

  /// E.164, between the payment and the return only.
  final String? phone;

  bool get isUnread => unreadCount > 0;

  /// « Toyota RAV4 · 24 → 27 oct. »
  String get subject => '$vehicleTitle · ${formatCompactPeriod(startAt, endAt)}';

  /// « SH », « W » for the support.
  String get initials {
    if (isSupport) return 'W';
    final words = name.trim().split(RegExp(r'\s+')).where((word) => word.isNotEmpty);
    return words.take(2).map((word) => word[0].toUpperCase()).join();
  }
}

@immutable
sealed class ChatEntry {
  const ChatEntry(this.sentAt);

  final DateTime sentAt;
}

enum ChatDelivery { sent, sending, failed }

class ChatMessage extends ChatEntry {
  const ChatMessage(
    this.text,
    super.sentAt, {
    this.id = '',
    this.sequence,
    this.isMine = false,
    this.isRead = false,
    this.isMasked = false,
    this.isHidden = false,
    this.isReported = false,
    this.attachmentMime,
    this.duration,
    this.translation,
    this.delivery = ChatDelivery.sent,
  });

  factory ChatMessage.fromJson(Map<String, dynamic> json) => ChatMessage(
        json['body'] as String? ?? '',
        DateTime.parse(json['createdAt'] as String).toLocal(),
        id: json['id'] as String,
        sequence: json['sequence'] as String,
        isMine: json['isMine'] as bool,
        isRead: json['isMine'] == true && json['readAt'] != null,
        isMasked: json['masked'] as bool? ?? false,
        isHidden: json['hidden'] as bool? ?? false,
        isReported: json['reported'] as bool? ?? false,
        attachmentMime: (json['attachment'] as Map<String, dynamic>?)?['mime'] as String?,
        duration: switch ((json['attachment'] as Map<String, dynamic>?)?['durationMs']) {
          final int milliseconds => Duration(milliseconds: milliseconds),
          _ => null,
        },
        translation: json['translation'] as String?,
      );

  /// Of the API; the sending key while the message is not sent yet.
  final String id;
  final String? sequence;
  final String text;
  final bool isMine;
  final bool isRead;

  /// Contact details were hidden by the API.
  final bool isMasked;
  final bool isHidden;
  final bool isReported;
  final String? attachmentMime;

  /// Of a voice message.
  final Duration? duration;

  /// Written by a language model, in the language of the settings.
  final String? translation;
  final ChatDelivery delivery;

  bool get isVoice => attachmentMime?.startsWith('audio/') ?? false;
  bool get canTranslate => !isMine && !isHidden && text.isNotEmpty && translation == null;
  bool get canReport => !isMine && !isHidden && !isReported;
}

enum ChatEventKind {
  success,
  done,
  information,
  warning;

  static ChatEventKind fromApi(String tone) => values.asNameMap()[tone.toLowerCase()] ?? information;
}

/// « Paiement reçu · réservation confirmée »: written by Wayicar.
class ChatEvent extends ChatEntry {
  const ChatEvent(this.text, super.sentAt, {required this.kind});

  factory ChatEvent.fromJson(Map<String, dynamic> json) => ChatEvent(
        json['text'] as String,
        DateTime.parse(json['createdAt'] as String).toLocal(),
        kind: ChatEventKind.fromApi(json['tone'] as String),
      );

  final String text;
  final ChatEventKind kind;
}
