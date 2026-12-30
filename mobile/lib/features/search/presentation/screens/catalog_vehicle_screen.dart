import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/round_icon_button.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../auth/presentation/widgets/sign_in_prompt.dart';
import '../../../reviews/presentation/widgets/review_entry_points.dart';
import '../../../vehicles/domain/vehicle_codes.dart';
import '../../data/search_providers.dart';
import '../../domain/catalog_vehicle.dart';
import '../catalog_vehicle_controller.dart';
import '../widgets/search_widgets.dart';
import '../widgets/vehicle_booking_bar.dart';
import '../widgets/vehicle_overview.dart';
import '../widgets/vehicle_sheet_widgets.dart';

/// Figma 07 · Fiche véhicule (ECR-08), then what the frame does not draw:
/// equipment, options, approximate place, availability, reviews.
class CatalogVehicleScreen extends ConsumerWidget {
  const CatalogVehicleScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicle = ref.watch(catalogVehicleProvider(vehicleId));
    return switch (vehicle) {
      AsyncData(:final value) => _Sheet(vehicle: value),
      AsyncError(:final error) => Scaffold(
          appBar: const AppHeader(title: 'Véhicule'),
          body: ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(catalogVehicleProvider(vehicleId)),
          ),
        ),
      _ => const Scaffold(appBar: AppHeader(title: 'Véhicule'), body: LoadingView()),
    };
  }
}

class _Sheet extends ConsumerWidget {
  const _Sheet({required this.vehicle});

  final CatalogVehicle vehicle;

  void _book(BuildContext context, WidgetRef ref) {
    if (!ref.read(isSignedInProvider)) {
      promptSignIn(context, reason: 'Connectez-vous pour réserver ce véhicule.');
      return;
    }
    final period = ref.read(rentalPeriodProvider(vehicle.id));
    context.push(AppRoutes.bookingRequest(vehicle.id, startAt: period?.startAt, endAt: period?.endAt));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final approximate = vehicle.location.approximate ?? ref.watch(approximatePositionProvider(vehicle.id));
    return Scaffold(
      bottomNavigationBar: VehicleBookingBar(vehicle: vehicle, onBook: () => _book(context, ref)),
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: PhotoGallery(
              urls: vehicle.photoUrls,
              title: vehicle.title,
              overlay: [_GalleryActions(vehicleId: vehicle.id)],
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s20, AppSpacing.screenMargin, AppSpacing.s32),
            sliver: SliverList.list(
              children: [
                VehicleOverview(vehicle: vehicle),
                // Everything below is not drawn in Figma 07 (D-097).
                AppSpacing.gap12,
                Align(alignment: Alignment.centerLeft, child: CompareToggle(vehicleId: vehicle.id)),
                AppSpacing.gap12,
                SectionCard(title: 'Caractéristiques', child: FactGrid(facts: _characteristics(vehicle))),
                if (vehicle.equipment.isNotEmpty) ...[
                  AppSpacing.gap16,
                  SectionCard(
                    title: 'Équipements',
                    child: Wrap(
                      spacing: AppSpacing.s8,
                      runSpacing: AppSpacing.s8,
                      children: [for (final code in vehicle.equipment) _Tag(equipmentLabel(code))],
                    ),
                  ),
                ],
                if (vehicle.options.isNotEmpty) ...[
                  AppSpacing.gap16,
                  SectionCard(
                    title: 'Options',
                    child: FactGrid(facts: [
                      for (final option in vehicle.options)
                        (
                          optionLabel(option.code),
                          option.price == 0 ? 'Offert' : '${formatFcfa(option.price)} ${option.unit.label}',
                        ),
                    ]),
                  ),
                ],
                AppSpacing.gap16,
                SectionCard(
                  title: 'Lieu de remise',
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(vehicle.location.shortLabel, style: context.textStyles.labelLarge),
                      AppSpacing.gap4,
                      Text(
                        'Zone approximative : l’adresse exacte vous est communiquée après la confirmation de la réservation.',
                        style: context.textStyles.bodySmall,
                      ),
                      if (approximate != null) ...[AppSpacing.gap12, ApproximateAreaMap(point: approximate)],
                      if (vehicle.handoverStartTime != null && vehicle.handoverEndTime != null) ...[
                        AppSpacing.gap12,
                        Text(
                          'Remise et retour entre ${_hour(vehicle.handoverStartTime!)} et ${_hour(vehicle.handoverEndTime!)}',
                          style: context.textStyles.bodyMedium,
                        ),
                      ],
                    ],
                  ),
                ),
                AppSpacing.gap16,
                SectionCard(
                  title: 'Disponibilités',
                  child: PublicCalendar(vehicleId: vehicle.id, timezone: vehicle.location.timezone),
                ),
                AppSpacing.gap16,
                SectionCard(title: 'Conditions de location', child: FactGrid(facts: _conditions(vehicle))),
                if (vehicle.rentalRules case final rules? when rules.isNotEmpty) ...[
                  AppSpacing.gap16,
                  SectionCard(title: 'Règles du propriétaire', child: Text(rules, style: context.textStyles.bodyMedium)),
                ],
                if (vehicle.description case final description? when description.isNotEmpty) ...[
                  AppSpacing.gap16,
                  SectionCard(title: 'Description', child: Text(description, style: context.textStyles.bodyMedium)),
                ],
                AppSpacing.gap16,
                VehicleReviewsSection(vehicleId: vehicle.id),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// « 08:00 » → « 08h00 »
  static String _hour(String time) => time.replaceFirst(':', 'h');

  static List<(String, String)> _characteristics(CatalogVehicle vehicle) => [
        if (vehicle.version case final version? when version.isNotEmpty) ('Version', version),
        if (vehicle.category case final category?) ('Catégorie', categoryLabel(category)),
        if (vehicle.energy case final energy?) ('Énergie', energy.label),
        if (vehicle.transmission case final transmission?) ('Boîte de vitesses', transmission.label),
        if (vehicle.seats case final seats?) ('Places', '$seats'),
        if (vehicle.doors case final doors?) ('Portes', '$doors'),
        if (vehicle.year case final year?) ('Année', '$year'),
        if (vehicle.mileageKm case final km?) ('Kilométrage', '$km km'),
        if (vehicle.powerHp case final power?) ('Puissance', '$power ch'),
        if (vehicle.trunkLitres case final trunk?) ('Coffre', '$trunk L'),
        if (vehicle.evRangeKm case final range?) ('Autonomie', '$range km'),
        if (vehicle.color case final color? when color.isNotEmpty) ('Couleur', color),
      ];

  static List<(String, String)> _conditions(CatalogVehicle vehicle) {
    final pricing = vehicle.pricing;
    return [
      ('Durée minimale', '${pricing.minRentalDays} jour${pricing.minRentalDays > 1 ? 's' : ''}'),
      if (pricing.maxRentalDays case final max?) ('Durée maximale', '$max jours'),
      (
        'Kilométrage inclus',
        pricing.includedKmPerDay == null ? 'Illimité' : '${pricing.includedKmPerDay} km par jour',
      ),
      if (pricing.extraKmPrice case final extra?) ('Kilomètre supplémentaire', formatFcfa(extra)),
      if (pricing.weeklyDiscountPercent > 0) ('Réduction dès 7 jours', '${pricing.weeklyDiscountPercent} %'),
      if (pricing.monthlyDiscountPercent > 0) ('Réduction dès 30 jours', '${pricing.monthlyDiscountPercent} %'),
    ];
  }
}

/// « Retour », « Partager » and « Favori », laid on the photo.
class _GalleryActions extends StatelessWidget {
  const _GalleryActions({required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s4),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (context.canPop())
                RoundIconButton(label: 'Retour', icon: AppIcons.chevronLeft, floating: true, onPressed: context.pop),
              const Spacer(),
              RoundIconButton(
                label: 'Partager',
                icon: AppIcons.partager,
                floating: true,
                onPressed: () => showComingSoon(context),
              ),
              AppSpacing.gap12,
              FavoriteButton(vehicleId: vehicleId),
            ],
          ),
        ),
      );
}

class _Tag extends StatelessWidget {
  const _Tag(this.label);

  final String label;

  @override
  Widget build(BuildContext context) => Chip(
        label: Text(label),
        labelStyle: context.textStyles.labelMedium,
        backgroundColor: context.tokens.surfaceMuted,
        side: BorderSide.none,
      );
}
