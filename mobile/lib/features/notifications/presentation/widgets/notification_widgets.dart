import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../shared/widgets/round_icon_button.dart';
import '../../domain/notification_models.dart';
import '../../domain/notification_rules.dart';
import '../notification_controllers.dart';

/// The bell of the Explorer header (screen 05), with its unread dot.
class NotificationBell extends ConsumerWidget {
  const NotificationBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unread = ref.watch(unreadCountProvider);
    final label = badgeLabel(unread);
    return Stack(
      clipBehavior: Clip.none,
      children: [
        RoundIconButton(
          label: label == null ? 'Notifications' : 'Notifications, $label non lue${unread > 1 ? 's' : ''}',
          icon: AppIcons.bell,
          onPressed: () => context.push(AppRoutes.notifications),
        ),
        if (label != null)
          Positioned(
            top: AppSpacing.s2,
            right: AppSpacing.s4,
            child: IgnorePointer(
              child: Container(
                width: AppSizes.unreadPastille,
                height: AppSizes.unreadPastille,
                decoration: BoxDecoration(
                  color: context.colors.error,
                  shape: BoxShape.circle,
                  border: Border.all(color: context.colors.surface, width: AppSizes.focusBorderWidth),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

IconData _iconOf(NotificationCategory category) => switch (category) {
  NotificationCategory.bookings => Icons.event_available_outlined,
  NotificationCategory.payments => Icons.account_balance_wallet_outlined,
  NotificationCategory.contracts => Icons.draw_outlined,
  NotificationCategory.inspections => Icons.photo_camera_outlined,
  NotificationCategory.kyc => Icons.badge_outlined,
  NotificationCategory.disputes => Icons.gavel_outlined,
  NotificationCategory.messages => Icons.chat_bubble_outline,
  NotificationCategory.vehicles => Icons.directions_car_outlined,
  NotificationCategory.reviews => Icons.star_outline_rounded,
  NotificationCategory.security => Icons.shield_outlined,
  NotificationCategory.marketing => Icons.campaign_outlined,
  NotificationCategory.service => Icons.info_outline,
};

/// Actions of the menu of a notification.
enum NotificationAction { markRead, markUnread, archive, unarchive, delete }

/// One notification of the centre (ECR-14): category, title, two lines of
/// text, time, unread dot. A critical alert says « Important ».
class NotificationTile extends ConsumerWidget {
  const NotificationTile({super.key, required this.notification, required this.onTap, required this.onAction});

  final AppNotification notification;
  final VoidCallback onTap;
  final ValueChanged<NotificationAction> onAction;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tokens = context.tokens;
    final colors = context.colors;
    final now = ref.watch(clockProvider)();
    final unread = !notification.read;
    final critical = notification.isCritical;
    return Material(
      color: unread ? tokens.brandSoft : colors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadii.borderL,
        side: BorderSide(color: notification.isPinned ? colors.error : tokens.divider),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.s12, AppSpacing.s12, 0, AppSpacing.s12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: AppSizes.notificationIcon,
                height: AppSizes.notificationIcon,
                decoration: BoxDecoration(
                  color: critical ? tokens.dangerSoft : tokens.surfaceMuted,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  _iconOf(notification.category),
                  size: AppSizes.iconM,
                  color: critical ? tokens.danger : tokens.iconMuted,
                ),
              ),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: AppSpacing.s8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        if (critical)
                          Text('Important', style: context.textStyles.labelSmall?.copyWith(color: tokens.danger)),
                        Text(
                          '${notification.category.label} · ${relativeTime(notification.createdAt, now)}',
                          style: context.textStyles.labelSmall?.copyWith(color: tokens.textMuted),
                        ),
                      ],
                    ),
                    AppSpacing.gap4,
                    Text(
                      notification.title,
                      style: unread ? context.textStyles.titleSmall : context.textStyles.bodyLarge,
                    ),
                    AppSpacing.gap4,
                    Text(
                      notification.body,
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                      style: context.textStyles.bodySmall,
                    ),
                  ],
                ),
              ),
              Column(
                children: [
                  _Menu(notification: notification, onAction: onAction),
                  if (unread)
                    Semantics(
                      label: 'Non lue',
                      child: Container(
                        width: AppSizes.unreadPastille,
                        height: AppSizes.unreadPastille,
                        decoration: BoxDecoration(color: colors.primary, shape: BoxShape.circle),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Menu extends StatelessWidget {
  const _Menu({required this.notification, required this.onAction});

  final AppNotification notification;
  final ValueChanged<NotificationAction> onAction;

  @override
  Widget build(BuildContext context) {
    PopupMenuItem<NotificationAction> item(NotificationAction action, String label) =>
        PopupMenuItem(value: action, child: Text(label));
    return PopupMenuButton<NotificationAction>(
      tooltip: 'Actions',
      onSelected: onAction,
      itemBuilder: (_) => [
        if (notification.read)
          item(NotificationAction.markUnread, 'Marquer comme non lue')
        else
          item(NotificationAction.markRead, 'Marquer comme lue'),
        if (notification.canHide) ...[
          if (notification.archived)
            item(NotificationAction.unarchive, 'Remettre dans la boîte de réception')
          else
            item(NotificationAction.archive, 'Archiver'),
          item(NotificationAction.delete, 'Supprimer'),
        ],
      ],
    );
  }
}
