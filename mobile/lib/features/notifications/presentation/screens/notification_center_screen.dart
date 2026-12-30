import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/router/open_location.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/chip_row.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../domain/notification_models.dart';
import '../../domain/notification_rules.dart';
import '../notification_controllers.dart';
import '../widgets/notification_widgets.dart';

/// ECR-14 · MFC-09D: every notification, whatever its channel. Opening one
/// reads it and leads to its booking, contract, listing…
class NotificationCenterScreen extends ConsumerWidget {
  const NotificationCenterScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(notificationCenterProvider);
    final filter = ref.watch(inboxFilterProvider);
    final unread = ref.watch(unreadCountProvider);
    // Keeps the connectivity watched: actions are refused offline.
    ref.watch(isOfflineProvider);
    final filters = ref.read(inboxFilterProvider.notifier);
    final controller = ref.read(notificationCenterProvider.notifier);

    Future<void> open(AppNotification notification) async {
      final failure = await controller.open(notification);
      if (!context.mounted) return;
      if (failure != null) showMessage(context, failure.message);
      final route = routeForLink(notification.link);
      if (route != null) await context.openLocation(route);
    }

    Future<void> act(AppNotification notification, NotificationAction action) async {
      final Future<AppFailure?> change = switch (action) {
        NotificationAction.markRead => controller.markRead(notification),
        NotificationAction.markUnread => controller.markUnread(notification),
        NotificationAction.archive => controller.archive(notification),
        NotificationAction.unarchive => controller.unarchive(notification),
        NotificationAction.delete => _delete(context, controller, notification),
      };
      await reportFailure(context, change);
    }

    return Scaffold(
      appBar: AppHeader(
        title: 'Notifications',
        actions: [
          IconButton(
            tooltip: 'Préférences de notification',
            onPressed: () => context.push(AppRoutes.notificationPreferences),
            icon: const Icon(Icons.tune),
          ),
        ],
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ChipRow(
            children: [
              SelectableChip(
                label: 'Toutes',
                selected: filter == const InboxFilter(),
                onTap: () => filters.set(const InboxFilter()),
              ),
              SelectableChip(
                label: unread > 0 ? 'Non lues ($unread)' : 'Non lues',
                selected: filter.view == InboxView.unread,
                onTap: () => filters.set(const InboxFilter(view: InboxView.unread)),
              ),
              for (final category in inboxCategories)
                SelectableChip(
                  label: category.label,
                  selected: filter.category == category,
                  onTap: () => filters.set(InboxFilter(category: category)),
                ),
              SelectableChip(
                label: 'Archivées',
                selected: filter.view == InboxView.archived,
                onTap: () => filters.set(const InboxFilter(view: InboxView.archived)),
              ),
            ],
          ),
          Expanded(
            child: PagedListBody(
              state: state,
              header: [
                if (unread > 0 && filter.view != InboxView.archived)
                  Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: TextButton(
                      onPressed: () => reportFailure(context, controller.readAll()),
                      child: const Text('Tout marquer comme lu'),
                    ),
                  ),
              ],
              emptyMessage: filter.view == InboxView.archived
                  ? 'Aucune notification archivée.'
                  : 'Aucune notification pour le moment.',
              loadMoreLabel: 'Afficher plus de notifications',
              onRefresh: () => reportFailure(context, controller.refresh()),
              onRetry: controller.refresh,
              onLoadMore: () => reportFailure(context, controller.loadMore()),
              itemBuilder: (item) => NotificationTile(
                notification: item,
                onTap: () => open(item),
                onAction: (action) => act(item, action),
              ),
            ),
          ),
        ],
      ),
    );
  }

  static Future<AppFailure?> _delete(
    BuildContext context,
    NotificationCenterController controller,
    AppNotification notification,
  ) async {
    final confirmed = await confirmAction(
      context,
      title: 'Supprimer cette notification ?',
      message: 'Elle disparaîtra du centre de notifications sur tous vos appareils.',
      confirmLabel: 'Supprimer',
      isDestructive: true,
    );
    return confirmed ? controller.delete(notification) : null;
  }
}
