import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/router/open_location.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/initials_avatar.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../bookings/domain/booking.dart';
import '../../../bookings/presentation/owner_bookings_provider.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../../vehicles/domain/vehicle.dart';
import '../../../vehicles/domain/vehicle_codes.dart';
import '../../../vehicles/presentation/my_vehicles_controller.dart';
import '../../domain/owner_dashboard.dart';
import '../widgets/owner_vehicle_card.dart';
import '../widgets/pending_request_card.dart';
import '../widgets/revenue_card.dart';

/// Figma 15 · Propriétaire, tableau de bord. Computed on the phone from the
/// bookings and vehicles until MFC-12 brings its own API.
class OwnerDashboardScreen extends ConsumerWidget {
  const OwnerDashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bookings = ref.watch(ownerBookingsProvider);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      body: SafeArea(
        bottom: false,
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(ownerBookingsProvider);
            await ref.read(myVehiclesProvider.notifier).refresh();
          },
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.screenMargin,
              AppSpacing.s8,
              AppSpacing.screenMargin,
              AppSpacing.s24,
            ),
            children: [
              const _Header(),
              AppSpacing.gap20,
              ...switch (bookings) {
                AsyncValue(:final value?) => _activity(ref.watch(clockProvider)(), value),
                AsyncValue(:final error?) => [
                    ErrorView(
                      message: error is AppFailure ? error.message : AppFailure.unknownMessage,
                      onRetry: () => ref.invalidate(ownerBookingsProvider),
                    ),
                  ],
                _ => const [LoadingView()],
              },
              AppSpacing.gap20,
              const _VehiclesTitle(),
              AppSpacing.gap20,
              ..._vehicles(context, ref.watch(myVehiclesProvider), bookings.value?.items ?? const []),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _activity(DateTime now, OwnerBookings bookings) {
    final requests = pendingRequests(bookings.items, now);
    return [
      RevenueCard(months: monthlyRevenue(bookings.items, now), isComplete: bookings.isComplete),
      if (requests.isNotEmpty) ...[
        AppSpacing.gap20,
        _RequestsTitle(count: requests.length),
      ],
      for (final request in requests) ...[AppSpacing.gap20, PendingRequestCard(request: request)],
    ];
  }

  List<Widget> _vehicles(
    BuildContext context,
    AsyncValue<List<VehicleSummary>> vehicles,
    List<BookingSummary> bookings,
  ) =>
      switch (vehicles) {
        AsyncValue(:final value?) when value.isEmpty => [
            Text('Aucun véhicule pour le moment.', style: context.textStyles.bodyMedium),
          ],
        AsyncValue(:final value?) => [
            for (final vehicle in value)
              if (vehicle.status != VehicleStatus.deleted) ...[
                OwnerVehicleCard(
                  vehicle: vehicle,
                  situation: vehicleSituation(vehicle, bookings),
                  onTap: () => context.push(AppRoutes.vehicle(vehicle.id)),
                ),
                AppSpacing.gap20,
              ],
          ],
        AsyncValue(:final error?) => [
            FailureMessage(error is AppFailure ? error.message : AppFailure.unknownMessage),
          ],
        _ => const [LoadingView()],
      };
}

class _Header extends ConsumerWidget {
  const _Header();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider).value;
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Espace propriétaire',
                style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
              ),
              AppSpacing.gap2,
              Text('Bonjour ${user?.firstName ?? ''}'.trim(), style: context.textStyles.headlineMedium),
            ],
          ),
        ),
        AppSpacing.gap12,
        Semantics(
          button: true,
          label: 'Mon profil',
          excludeSemantics: true,
          child: InkResponse(
            onTap: () => context.go(AppRoutes.profile),
            child: InitialsAvatar(user?.initials ?? ''),
          ),
        ),
      ],
    );
  }
}

class _RequestsTitle extends StatelessWidget {
  const _RequestsTitle({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(
            child: Text(count > 1 ? 'Demandes à traiter' : 'Demande à traiter', style: context.textStyles.titleMedium),
          ),
          AppSpacing.gap8,
          StatusBadge(label: count > 1 ? '$count nouvelles' : '1 nouvelle', tone: StatusTone.warning),
        ],
      );
}

class _VehiclesTitle extends StatelessWidget {
  const _VehiclesTitle();

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(child: Text('Mes véhicules', style: context.textStyles.titleMedium)),
          AppSpacing.gap8,
          Semantics(
            button: true,
            child: InkResponse(
              // The list holds the checks made before a new listing.
              onTap: () => context.openLocation(AppRoutes.vehicles),
              child: Row(
                children: [
                  AppIcon(AppIcons.plus, size: AppSizes.iconS, color: context.colors.primary),
                  AppSpacing.gap4,
                  Text('Ajouter', style: context.textStyles.labelMedium?.copyWith(color: context.colors.primary)),
                ],
              ),
            ),
          ),
        ],
      );
}
