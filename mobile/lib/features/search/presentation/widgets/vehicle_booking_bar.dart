import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../domain/catalog_vehicle.dart';
import '../catalog_vehicle_controller.dart';
import 'period_picker.dart';
import 'vehicle_sheet_widgets.dart';

Future<void> _choosePeriod(BuildContext context, WidgetRef ref, String vehicleId) async {
  final current = ref.read(rentalPeriodProvider(vehicleId));
  final period = await ref.read(periodPickerProvider)(context, initial: current);
  if (period != null && context.mounted) {
    ref.read(rentalPeriodProvider(vehicleId).notifier).choose(period.startAt, period.endAt);
  }
}

/// « Barre de réservation » (Figma 07). Its underlined line opens the dates,
/// then the detail of their price.
class VehicleBookingBar extends ConsumerWidget {
  const VehicleBookingBar({super.key, required this.vehicle, required this.onBook});

  final CatalogVehicle vehicle;
  final VoidCallback onBook;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final period = ref.watch(rentalPeriodProvider(vehicle.id));
    final quote = ref.watch(vehicleQuoteProvider(vehicle.id)).value;
    final bookable = quote?.available ?? true;
    final link = switch (quote) {
      _ when period == null => 'Choisir vos dates',
      null => 'Voir vos dates',
      _ when !bookable => 'Indisponible à ces dates',
      _ => 'Total ${formatFcfa(quote.totalAmount)}',
    };
    return ActionBar(
      child: Row(
        spacing: AppSpacing.s12,
        children: [
          Expanded(
            child: InkWell(
              onTap: () => period == null ? _choosePeriod(context, ref, vehicle.id) : _showDates(context),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: AppSpacing.s2,
                children: [
                  if (vehicle.pricing.dailyPrice case final price?)
                    _OneLine(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.baseline,
                        textBaseline: TextBaseline.alphabetic,
                        spacing: AppSpacing.s4,
                        children: [
                          Text(formatFcfa(price), style: context.tokens.price),
                          Text('/ jour', style: context.textStyles.bodySmall),
                        ],
                      ),
                    ),
                  _OneLine(
                    child: Text(
                      link,
                      style: context.textStyles.bodySmall?.copyWith(
                        color: bookable ? context.tokens.neutral : context.tokens.danger,
                        decoration: TextDecoration.underline,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, AppSizes.buttonHeight),
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16),
            ),
            onPressed: bookable ? onBook : null,
            child: Text(vehicle.instantBooking ? 'Réserver' : 'Demander à réserver'),
          ),
        ],
      ),
    );
  }

  Future<void> _showDates(BuildContext context) => showModalBottomSheet<void>(
        context: context,
        showDragHandle: true,
        isScrollControlled: true,
        builder: (_) => _DatesSheet(vehicle: vehicle),
      );
}

/// Shrinks on a narrow phone or with a large font, never wraps.
class _OneLine extends StatelessWidget {
  const _OneLine({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) =>
      FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: child);
}

/// The chosen dates and their quote, line by line. Not drawn in Figma.
class _DatesSheet extends ConsumerWidget {
  const _DatesSheet({required this.vehicle});

  final CatalogVehicle vehicle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final period = ref.watch(rentalPeriodProvider(vehicle.id));
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Vos dates', style: context.textStyles.titleMedium),
            AppSpacing.gap8,
            if (period != null) Text(period.label, style: context.textStyles.labelLarge),
            AppSpacing.gap12,
            switch (ref.watch(vehicleQuoteProvider(vehicle.id))) {
              AsyncData(:final value?) => QuoteBreakdown(quote: value, dailyPrice: vehicle.pricing.dailyPrice),
              AsyncError(:final error) =>
                FailureMessage(error is AppFailure ? error.message : AppFailure.unknownMessage),
              _ => const LinearProgressIndicator(),
            },
            AppSpacing.gap16,
            SecondaryButton(
              label: 'Modifier les dates',
              onPressed: () => _choosePeriod(context, ref, vehicle.id),
            ),
          ],
        ),
      ),
    );
  }
}
