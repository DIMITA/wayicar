import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../my_bookings_controller.dart';
import '../widgets/booking_widgets.dart';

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
    return Scaffold(
      appBar: const AppHeader(title: 'Réservations', showBack: false),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (isOwner)
            _ChipRow(children: [
              for (final (role, label) in const [(null, 'Toutes'), (BookingRole.renter, 'Locataire'), (BookingRole.owner, 'Propriétaire')])
                SelectableChip(label: label, selected: state.role == role, onTap: () => notifier.setRole(role)),
            ]),
          _ChipRow(children: [
            for (final group in BookingStatusGroup.values)
              SelectableChip(
                label: group == BookingStatusGroup.toHandle && state.role == BookingRole.owner ? 'Demandes reçues' : group.label,
                selected: state.group == group,
                onTap: () => notifier.setGroup(group),
              ),
          ]),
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
    );
  }
}

class _ChipRow extends StatelessWidget {
  const _ChipRow({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, 0),
        child: Row(
          children: [
            for (var i = 0; i < children.length; i++) ...[if (i > 0) AppSpacing.gap8, children[i]],
          ],
        ),
      );
}

class _BookingList extends ConsumerWidget {
  const _BookingList({required this.items, required this.state});

  final List<BookingSummary> items;
  final MyBookingsState state;

  String get _emptyMessage => switch (state.group) {
        BookingStatusGroup.all => state.role == BookingRole.owner
            ? 'Vous n’avez pas encore reçu de demande de réservation.'
            : 'Vous n’avez pas encore de réservation. Trouvez un véhicule depuis l’onglet Explorer.',
        BookingStatusGroup.toHandle => 'Aucune réservation n’attend de réponse ni de paiement.',
        _ => 'Aucune réservation dans cette catégorie.',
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
          if (state.savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt), AppSpacing.gap12],
          if (items.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s32),
              child: Text(_emptyMessage, textAlign: TextAlign.center, style: context.textStyles.bodyLarge),
            ),
          for (final summary in items) ...[
            BookingSummaryCard(summary: summary, onTap: () => context.push(AppRoutes.booking(summary.id))),
            AppSpacing.gap12,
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
