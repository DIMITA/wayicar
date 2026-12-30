import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../../../shared/state/current_user_id.dart';
import '../../bookings/data/booking_providers.dart';
import '../../bookings/presentation/booking_detail_controller.dart';
import '../domain/conversation.dart';

const _conversationsShown = 20;

// TODO(messagerie): the API has no messages yet. One conversation per booking,
// without any message, until the module exists (D-087).
final conversationsProvider = FutureProvider.autoDispose<List<Conversation>>((ref) async {
  if (ref.watch(currentUserIdProvider) == null) return const [];
  final result = await ref
      .watch(bookingRepositoryProvider)
      .list(statuses: const [], page: 1, pageSize: _conversationsShown);
  return switch (result) {
    Success(:final value) => value.items.map(Conversation.ofSummary).toList(),
    Failure(:final failure) => throw failure,
  };
});

final conversationProvider = Provider.autoDispose.family<AsyncValue<Conversation>, String>(
  (ref, bookingId) =>
      ref.watch(bookingDetailProvider(bookingId)).whenData((detail) => Conversation.ofBooking(detail.booking)),
);

final chatEntriesProvider = Provider.autoDispose.family<List<ChatEntry>, String>((ref, bookingId) => const []);
