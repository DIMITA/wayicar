import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/chip_row.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/offline_copy_note.dart';
import '../../../../shared/widgets/segmented_tabs.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../my_bookings_controller.dart';
import '../widgets/booking_summary_card.dart';

/// Figma 12 · Mes réservations (MFC-05G): as renter and, for owners, the
/// requests received. Readable offline from the last copy.
class BookingsScreen extends ConsumerWidget {
  const BookingsScreen({super.key});

  Future<void> _refresh(BuildContext context, WidgetRef ref) async {
    final failure = await ref.read(myBookingsProvider.notifier).refresh();
    if (failure != null && context.mounted) showMessage(context, failure.message);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(myBookingsProvider);
    final isOwner = ref.watch(currentUserProvider.select((user) => user.value?.isOwner ?? false));
    final notifier = ref.read(myBookingsProvider.notifier);
    final count = state.upcomingCount ?? 0;
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      body: SafeArea(
        bottom: false,
        child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, AppSpacing.s16),
            child: Semantics(header: true, child: Text('Réservations', style: context.textStyles.headlineMedium)),
          ),
          Padding(
            padding: AppSpacing.screenHorizontal,
            child: SegmentedTabs(
              tabs: [
                for (final group in BookingStatusGroup.values)
                  (group, group == BookingStatusGroup.upcoming && count > 0 ? '${group.label} ($count)' : group.label),
              ],
              selected: state.group,
              onSelected: notifier.setGroup,
            ),
          ),
          // Not drawn in Figma: an owner may also rent.
          if (isOwner)
            Padding(
              padding: const EdgeInsets.only(top: AppSpacing.s8),
              child: ChipRow(children: [
                for (final (role, label) in const [
                  (null, 'Toutes'),
                  (BookingRole.renter, 'Locataire'),
                  (BookingRole.owner, 'Propriétaire'),
                ])
                  SelectableChip(label: label, selected: state.role == role, onTap: () => notifier.setRole(role)),
              ]),
            ),
          Expanded(
            child: switch (state.items) {
              AsyncData(:final value) => RefreshIndicator(
                  onRefresh: () => _refresh(context, ref),
                  child: _BookingList(items: value, state: state),
                ),
              AsyncError(:final error) => ErrorView(
                  message: error is AppFailure ? error.message : AppFailure.unknownMessage,
                  onRetry: notifier.refresh,
                ),
              _ => const LoadingView(),
            },
          ),
        ],
        ),
      ),
    );
  }
}

class _BookingList extends ConsumerWidget {
  const _BookingList({required this.items, required this.state});

  final List<BookingSummary> items;
  final MyBookingsState state;

  String get _emptyMessage => switch (state.group) {
        BookingStatusGroup.upcoming => state.role == BookingRole.owner
            ? 'Vous n’avez pas de demande ni de location à venir.'
            : 'Vous n’avez pas de réservation à venir. Trouvez un véhicule depuis l’onglet Explorer.',
        BookingStatusGroup.ongoing => 'Aucune location en cours.',
        BookingStatusGroup.past => 'Aucune réservation passée.',
      };

  Future<void> _loadMore(BuildContext context, WidgetRef ref) async {
    final failure = await ref.read(myBookingsProvider.notifier).loadMore();
    if (failure != null && context.mounted) showMessage(context, failure.message);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => ListView(
        padding: const EdgeInsets.all(AppSpacing.screenMargin),
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (state.savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt, reassurance: 'Vos réservations restent consultables.'), AppSpacing.gap16],
          if (items.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s32),
              child: Text(_emptyMessage, textAlign: TextAlign.center, style: context.textStyles.bodyLarge),
            ),
          for (final summary in items) ...[
            BookingSummaryCard(summary: summary, onTap: () => context.push(summaryDestination(summary))),
            AppSpacing.gap16,
          ],
          if (state.hasMore)
            SecondaryButton(
              label: 'Afficher plus de réservations',
              isLoading: state.loadingMore,
              onPressed: () => _loadMore(context, ref),
            ),
        ],
      );
}
