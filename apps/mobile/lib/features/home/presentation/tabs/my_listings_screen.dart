import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/routes.dart';
import '../../../../core/theme/colors.dart';
import '../../../../core/theme/spacing.dart';
import '../../../../core/theme/typography.dart';
import '../../../../shared/widgets/cp_top_app_bar.dart';
import '../../../../shared/widgets/cp_stat_card.dart';
import '../../../../shared/widgets/cp_button.dart';
import '../../../listing/application/current_user_vehicles_provider.dart';
import '../../../listing/presentation/widgets/vehicle_card.dart';
import '../../../realtime/realtime_client.dart';
import '../../../realtime/realtime_provider.dart';

class MyListingsScreen extends ConsumerWidget {
  const MyListingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // ── Realtime snackbar — UNTOUCHED ────────────────────────
    ref.listen<AsyncValue<RealtimeEvent>>(
      realtimeEventsProvider,
      (prev, next) {
        next.whenData((evt) {
          if (evt.type != 'vehicle.statusChanged') return;
          ref.invalidate(currentUserVehiclesProvider);
          final isApproved = evt.status == 'approved';
          final message = isApproved
              ? "Ton annonce ${evt.summary ?? ''} a été approuvée 🎉"
              : "Ton annonce ${evt.summary ?? ''} a été refusée${evt.rejectReason != null ? ' — ${evt.rejectReason}' : ''}";
          ScaffoldMessenger.maybeOf(context)?.showSnackBar(
            SnackBar(
              content: Text(message),
              backgroundColor:
                  isApproved ? CpColors.primary : CpColors.tertiaryContainer,
            ),
          );
        });
      },
    );

    final vehicles = ref.watch(currentUserVehiclesProvider);

    return Scaffold(
      backgroundColor: CpColors.surface,
      appBar: const CpTopAppBar(),
      body: SafeArea(
        top: false,
        child: vehicles.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(
            child: Padding(
              padding: const EdgeInsets.all(CpSpacing.containerMargin),
              child: Text('Erreur : $e'),
            ),
          ),
          data: (list) {
            final activeCount =
                list.where((v) => v.status == 'approved').length;
            final pendingCount =
                list.where((v) => v.status == 'pending').length;

            return RefreshIndicator(
              onRefresh: () async =>
                  ref.invalidate(currentUserVehiclesProvider),
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  CpSpacing.containerMargin,
                  CpSpacing.stackGap,
                  CpSpacing.containerMargin,
                  24,
                ),
                children: [
                  Text('Tableau de bord Hôte',
                      style: CpTypography.headlineMd()
                          .copyWith(color: CpColors.onBackground),),
                  const SizedBox(height: CpSpacing.stackGap),
                  // ── Listings stat card (real data) ────────────
                  CpStatCard(
                    label: 'Annonces actives',
                    value: '$activeCount',
                    decoIcon: Icons.directions_car,
                    footer: Row(
                      children: [
                        const Icon(Icons.pending_actions,
                            size: 18, color: CpColors.onSurfaceVariant,),
                        const SizedBox(width: CpSpacing.base),
                        Text(
                          pendingCount > 0
                              ? '$pendingCount en attente de validation'
                              : 'Toutes vos annonces sont à jour',
                          style: CpTypography.bodySm()
                              .copyWith(color: CpColors.onSurfaceVariant),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: CpSpacing.stackGap),
                  CpButton(
                    label: 'Ajouter un véhicule',
                    icon: Icons.add_circle,
                    onPressed: () => context.go(Routes.listingIntro),
                  ),
                  const SizedBox(height: CpSpacing.sectionPadding),
                  // ── Listings section ──────────────────────────
                  Text('Mes annonces',
                      style: CpTypography.headlineMd()
                          .copyWith(color: CpColors.onBackground),),
                  const SizedBox(height: CpSpacing.stackGap),
                  if (list.isEmpty)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 40),
                      child: Column(
                        children: [
                          const Icon(Icons.directions_car,
                              size: 64, color: CpColors.outline,),
                          const SizedBox(height: CpSpacing.stackGap),
                          Text(
                            "Tu n'as pas encore mis de véhicule en location."
                            ' Ça prend ~5 min : photos, prix, calendrier.',
                            textAlign: TextAlign.center,
                            style: CpTypography.bodyMd()
                                .copyWith(color: CpColors.onSurfaceVariant),
                          ),
                        ],
                      ),
                    )
                  else
                    ...list.map((v) => VehicleCard(vehicle: v)),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
