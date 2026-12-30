import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_icons.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/widgets/app_icon.dart';
import '../../../shared/widgets/async_states.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/summary_rows.dart';
import '../../bookings/domain/booking_codes.dart';
import '../../bookings/presentation/booking_detail_controller.dart';
import '../../bookings/presentation/widgets/booking_widgets.dart';
import '../domain/conversation.dart';
import 'messaging_providers.dart';
import 'widgets/chat_composer.dart';
import 'widgets/chat_thread.dart';
import 'widgets/conversation_avatar.dart';

/// Figma 13b to 13f · Conversation about a booking. The interface only: the
/// API has no messages yet, sending says so.
class ConversationScreen extends ConsumerWidget {
  const ConversationScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return switch (ref.watch(conversationProvider(bookingId))) {
      AsyncValue(value: final conversation?) => Scaffold(
          backgroundColor: context.tokens.surfaceMuted,
          body: Column(
            children: [
              _Header(conversation),
              Expanded(
                child: ChatThread(
                  entries: ref.watch(chatEntriesProvider(bookingId)),
                  // The relay stops with the rental.
                  showsRelay: conversation.status == BookingStatus.confirmed,
                ),
              ),
              const ChatComposer(),
            ],
          ),
        ),
      AsyncValue(:final error?) => Scaffold(
          appBar: const AppHeader(title: 'Conversation'),
          body: ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(bookingDetailProvider(bookingId)),
          ),
        ),
      _ => const Scaffold(appBar: AppHeader(title: 'Conversation'), body: LoadingView()),
    };
  }
}

/// « En-tête conversation »: the person, then the booking.
class _Header extends StatelessWidget {
  const _Header(this.conversation);

  final Conversation conversation;

  @override
  Widget build(BuildContext context) => Column(
        children: [
          ColoredBox(
            color: context.colors.surface,
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(AppSpacing.s8, 0, AppSpacing.s8, AppSpacing.s8),
                child: Row(
                  children: [
                    ChatIconButton(
                      icon: AppIcons.chevronLeft,
                      label: 'Retour',
                      onPressed: () => context.canPop() ? context.pop() : context.go(AppRoutes.messages),
                    ),
                    AppSpacing.gap8,
                    ConversationAvatar.small(conversation),
                    AppSpacing.gap8,
                    Expanded(child: _Person(conversation)),
                    AppSpacing.gap8,
                    ChatIconButton(
                      icon: AppIcons.phone,
                      label: 'Appeler',
                      onPressed: () => showComingSoon(context),
                    ),
                  ],
                ),
              ),
            ),
          ),
          _LinkedBooking(conversation),
        ],
      );
}

class _Person extends StatelessWidget {
  const _Person(this.conversation);

  final Conversation conversation;

  @override
  Widget build(BuildContext context) {
    final presence = conversation.presence;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          conversation.name,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: context.textStyles.titleSmall,
        ),
        AppSpacing.gap2,
        Row(
          children: [
            if (presence.isOnline) ...[
              Container(
                width: AppSizes.markerDot,
                height: AppSizes.markerDot,
                decoration: BoxDecoration(color: context.tokens.online, shape: BoxShape.circle),
              ),
              AppSpacing.gap6,
            ],
            Expanded(
              child: Text(
                presence.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: context.textStyles.bodySmall?.copyWith(
                  color: presence.isOnline ? context.colors.onPrimaryContainer : null,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// « Réservation liée »: opens the booking.
class _LinkedBooking extends StatelessWidget {
  const _LinkedBooking(this.conversation);

  final Conversation conversation;

  @override
  Widget build(BuildContext context) => Material(
        color: context.tokens.surfaceMuted,
        shape: Border(bottom: BorderSide(color: context.tokens.divider)),
        child: InkWell(
          onTap: () => context.push(AppRoutes.booking(conversation.bookingId)),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.s16,
              AppSpacing.s10,
              AppSpacing.s16,
              AppSpacing.s10 + AppSizes.borderWidth,
            ),
            child: Row(
              children: [
                VehicleThumbnail.chat(conversation.vehiclePhotoUrl),
                AppSpacing.gap12,
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(conversation.subject, style: context.textStyles.labelMedium),
                      AppSpacing.gap2,
                      Text(conversation.context, style: context.textStyles.bodySmall),
                    ],
                  ),
                ),
                AppSpacing.gap12,
                BookingStatusBadge(conversation.status),
              ],
            ),
          ),
        ),
      );
}

/// 44 × 44, icon alone.
class ChatIconButton extends StatelessWidget {
  const ChatIconButton({super.key, required this.icon, required this.label, required this.onPressed});

  final String icon;
  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: AppSizes.minTouchTarget,
        child: IconButton(
          tooltip: label,
          padding: EdgeInsets.zero,
          onPressed: onPressed,
          icon: AppIcon(icon, color: context.colors.onSurface),
        ),
      );
}
