import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/booking_codes.dart';
import '../booking_detail_controller.dart';

/// MFC-05G · Chronologie: every event of the booking, oldest first.
class BookingHistoryScreen extends ConsumerWidget {
  const BookingHistoryScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final events = ref.watch(bookingEventsProvider(bookingId));
    return Scaffold(
      appBar: const AppHeader(title: 'Historique'),
      body: switch (events) {
        AsyncData(:final value) when value.isEmpty =>
          Center(child: Text('Aucun événement pour le moment.', style: context.textStyles.bodyLarge)),
        AsyncData(:final value) => ListView.separated(
            padding: AppSpacing.screenPadding,
            itemCount: value.length,
            separatorBuilder: (_, _) => const Divider(),
            itemBuilder: (context, index) {
              final event = value[index];
              return Padding(
                padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(bookingEventLabel(event.type), style: context.textStyles.labelLarge),
                    Text(
                      formatDateTime(event.occurredAt.toLocal()),
                      style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                    ),
                  ],
                ),
              );
            },
          ),
        AsyncError(:final error) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(bookingEventsProvider(bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}
