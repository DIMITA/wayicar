import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/booking.dart';
import '../booking_detail_controller.dart';

/// A screen about one booking: header, scrolling content, action bar.
class BookingScaffold extends ConsumerWidget {
  const BookingScaffold({
    super.key,
    required this.bookingId,
    required this.title,
    required this.children,
    required this.actions,
    this.backgroundColor,
  });

  final String bookingId;
  final String title;
  final List<Widget> Function(Booking booking) children;
  final Widget Function(Booking booking) actions;
  final Color? backgroundColor;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        backgroundColor: backgroundColor,
        appBar: AppHeader(title: title, backgroundColor: backgroundColor),
        body: switch (ref.watch(bookingDetailProvider(bookingId))) {
          AsyncValue(value: BookingDetail(:final booking)) => Column(
              children: [
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(
                      AppSpacing.screenMargin,
                      AppSpacing.s8,
                      AppSpacing.screenMargin,
                      AppSpacing.s24,
                    ),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children(booking)),
                  ),
                ),
                ActionBar(child: actions(booking)),
              ],
            ),
          AsyncValue(:final error?) => ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(bookingDetailProvider(bookingId)),
            ),
          _ => const LoadingView(),
        },
      );
}
