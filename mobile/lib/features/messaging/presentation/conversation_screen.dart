import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_icons.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/widgets/async_states.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/summary_rows.dart';
import '../../bookings/domain/booking_codes.dart';
import '../../bookings/presentation/widgets/booking_widgets.dart';
import '../data/messaging_data_providers.dart';
import '../domain/conversation.dart';
import 'chat_controller.dart';
import 'widgets/chat_composer.dart';
import 'widgets/chat_icon_button.dart';
import 'widgets/chat_thread.dart';
import 'widgets/conversation_avatar.dart';
import 'widgets/conversation_options.dart';

/// Figma 13b to 13f · Conversation about a booking (WF-16, MFC-12K).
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
                  bookingId: bookingId,
                  entries: ref.watch(chatEntriesProvider(bookingId)),
                  // The relay stops with the rental.
                  onWhatsApp: conversation.status == BookingStatus.confirmed
                      ? () => _reach(context, ref, conversation, _whatsApp)
                      : null,
                ),
              ),
              if (conversation.canWrite) ChatComposer(conversation) else _ClosedNote(conversation),
            ],
          ),
        ),
      AsyncValue(:final error?) => Scaffold(
          appBar: const AppHeader(title: 'Conversation'),
          body: ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(chatProvider(bookingId)),
          ),
        ),
      _ => const Scaffold(appBar: AppHeader(title: 'Conversation'), body: LoadingView()),
    };
  }
}

Uri _call(String phone) => Uri(scheme: 'tel', path: phone);
Uri _whatsApp(String phone) => Uri.https('wa.me', '/${phone.replaceAll(RegExp(r'\D'), '')}');

/// The number is known between the payment and the return only.
Future<void> _reach(BuildContext context, WidgetRef ref, Conversation conversation, Uri Function(String) toUri) async {
  final phone = conversation.phone;
  if (phone == null) {
    return showMessage(context, 'Le numéro s’affiche une fois la réservation payée, jusqu’au retour du véhicule.');
  }
  final opened = await ref.read(externalLauncherProvider)(toUri(phone));
  if (!opened && context.mounted) showMessage(context, 'Aucune application ne peut ouvrir ce numéro : $phone');
}

/// Instead of the composer: the messages stay readable.
class _ClosedNote extends StatelessWidget {
  const _ClosedNote(this.conversation);

  final Conversation conversation;

  @override
  Widget build(BuildContext context) => ColoredBox(
        color: context.colors.surface,
        child: SafeArea(
          top: false,
          child: Padding(
            padding: AppSpacing.screenPadding,
            child: Text(
              conversation.isBlocked
                  ? 'Vous avez bloqué cette personne. Débloquez-la pour lui écrire.'
                  : 'Cette conversation est close. Vous pouvez encore la relire.',
              textAlign: TextAlign.center,
              style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.neutral),
            ),
          ),
        ),
      );
}

/// « En-tête conversation »: the person, then the booking.
class _Header extends ConsumerWidget {
  const _Header(this.conversation);

  final Conversation conversation;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Column(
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
                    Expanded(
                      child: Semantics(
                        button: true,
                        hint: 'Options de la conversation',
                        child: InkWell(
                          onTap: () => showConversationOptions(context, ref, conversation),
                          child: Row(
                            children: [
                              ConversationAvatar.small(conversation),
                              AppSpacing.gap8,
                              Expanded(child: _Person(conversation)),
                            ],
                          ),
                        ),
                      ),
                    ),
                    AppSpacing.gap8,
                    ChatIconButton(
                      icon: AppIcons.phone,
                      label: 'Appeler',
                      onPressed: () => _reach(context, ref, conversation, _call),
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
