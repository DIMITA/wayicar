import 'package:flutter/foundation.dart';

import '../../../core/utils/date_formats.dart';
import '../../bookings/domain/booking.dart';
import '../../bookings/domain/booking_codes.dart';
import '../../bookings/domain/booking_rules.dart';

/// Whether the other person is there: « En ligne », « Vu le 13 oct. ».
@immutable
class Presence {
  const Presence(this.label, {this.isOnline = false});

  static const online = Presence('En ligne', isOnline: true);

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
  });

  factory Conversation.ofSummary(BookingSummary summary) => Conversation(
        bookingId: summary.id,
        name: summary.counterpartName,
        vehicleTitle: summary.vehicle.title,
        vehiclePhotoUrl: summary.vehicle.mainPhotoUrl,
        startAt: bookingWallClock(summary.startAt, summary.vehicle.timezone),
        endAt: bookingWallClock(summary.endAt, summary.vehicle.timezone),
        status: summary.status,
        context: 'Référence ${summary.reference}',
        presence: Presence(summary.role == BookingRole.owner ? 'Locataire' : 'Propriétaire'),
      );

  factory Conversation.ofBooking(Booking booking) {
    final isOwner = booking.role == BookingRole.owner;
    return Conversation(
      bookingId: booking.id,
      name: isOwner ? booking.renter.firstName : booking.owner.firstName,
      vehicleTitle: booking.vehicle.title,
      vehiclePhotoUrl: booking.vehicle.mainPhotoUrl,
      startAt: bookingWallClock(booking.startAt, booking.vehicle.timezone),
      endAt: bookingWallClock(booking.endAt, booking.vehicle.timezone),
      status: booking.status,
      context: 'Référence ${booking.reference}',
      presence: Presence(isOwner ? 'Locataire' : 'Propriétaire'),
    );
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

  bool get isUnread => unreadCount > 0;

  /// « Toyota RAV4 · 24 → 27 oct. »
  String get subject => '$vehicleTitle · ${formatCompactPeriod(startAt, endAt)}';

  /// « SH », « W » for the support.
  String get initials {
    if (isSupport) return 'W';
    final words = name.trim().split(RegExp(r'\s+')).where((word) => word.isNotEmpty);
    return words.take(2).map((word) => word[0].toUpperCase()).join();
  }

  bool matches(String query) {
    final needle = query.trim().toLowerCase();
    return needle.isEmpty || name.toLowerCase().contains(needle) || vehicleTitle.toLowerCase().contains(needle);
  }
}

@immutable
sealed class ChatEntry {
  const ChatEntry(this.sentAt);

  final DateTime sentAt;
}

class ChatMessage extends ChatEntry {
  const ChatMessage(this.text, super.sentAt, {this.isMine = false, this.isRead = false});

  final String text;
  final bool isMine;
  final bool isRead;
}

enum ChatEventKind { success, done, information, warning }

/// « Paiement reçu · réservation confirmée »: written by Wayicar.
class ChatEvent extends ChatEntry {
  const ChatEvent(this.text, super.sentAt, {required this.kind});

  final String text;
  final ChatEventKind kind;
}
