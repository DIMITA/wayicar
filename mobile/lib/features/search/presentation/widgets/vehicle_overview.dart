import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/initials_avatar.dart';
import '../../../bookings/domain/booking_rules.dart';
import '../../domain/catalog_vehicle.dart';
import '../search_labels.dart';
import '../../domain/search_results.dart';

/// « Contenu » of Figma 07: title, characteristics, owner, « Bon à savoir ».
class VehicleOverview extends StatelessWidget {
  const VehicleOverview({super.key, required this.vehicle});

  final CatalogVehicle vehicle;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.s20,
        children: [
          _Title(vehicle: vehicle),
          _Specs(vehicle: vehicle),
          const Divider(),
          _Owner(firstName: vehicle.ownerFirstName ?? ''),
          const Divider(),
          Text('Bon à savoir', style: context.textStyles.titleMedium),
          ..._goodToKnow(vehicle),
        ],
      );

  static List<Widget> _goodToKnow(CatalogVehicle vehicle) {
    final pricing = vehicle.pricing;
    final deposit = pricing.depositAmount;
    final includedKm = pricing.includedKmPerDay;
    final extraKm = pricing.extraKmPrice;
    final cancellation = vehicle.cancellation;
    final freeUntil = cancellation == null ? null : freeCancellationLimit(cancellation);
    return [
      // Figma promises an insurance that does not exist yet (D-091).
      if (deposit > 0)
        _Fact(
          icon: AppIcons.shieldCheck,
          title: 'Caution de ${formatFcfa(deposit)}',
          text: 'Payée avec la location, elle vous est rendue après le retour du véhicule sans dommage.',
        )
      else
        const _Fact(
          icon: AppIcons.shieldCheck,
          title: 'Sans caution',
          text: 'Le propriétaire ne demande pas de caution pour ce véhicule.',
        ),
      _Fact(
        icon: AppIcons.compteur,
        title: includedKm == null ? 'Kilométrage illimité' : '$includedKm km par jour inclus',
        text: includedKm == null
            ? 'Vous roulez sans supplément au kilomètre.'
            : extraKm == null
                ? null
                : 'Au-delà : ${formatFcfa(extraKm)} par km.',
      ),
      if (freeUntil != null) _Fact(icon: AppIcons.calendar, title: 'Annulation gratuite', text: freeUntil),
      if (pricing.delivery case final delivery?)
        _Fact(icon: AppIcons.mapPin, title: 'Livraison possible', text: deliveryOfferLabel(delivery)),
      if (pricing.halfDayPrice case final halfDay?)
        _Fact(
          icon: AppIcons.clock,
          title: 'Demi-journée à ${formatFcfa(halfDay)}',
          text: 'Pour une location de quelques heures.',
        ),
      if (vehicle.instantBooking)
        const _Fact(
          icon: AppIcons.check,
          title: 'Réservation instantanée',
          text: 'Vous réservez sans attendre l’accord du propriétaire.',
        ),
    ];
  }
}

/// « Titre »: the name, then « ★ 4,9 · 38 avis · Haie Vive, Cotonou ».
class _Title extends StatelessWidget {
  const _Title({required this.vehicle});

  final CatalogVehicle vehicle;

  @override
  Widget build(BuildContext context) {
    final average = vehicle.ratingAverage;
    final place = vehicle.location.shortLabel;
    final details = context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: AppSpacing.s6,
      children: [
        Text(vehicle.title, style: context.textStyles.headlineMedium),
        if (average == null)
          Text(['Pas encore d’avis', if (place.isNotEmpty) place].join(' · '), style: details)
        else
          Row(
            spacing: AppSpacing.s4,
            children: [
              AppIcon(AppIcons.star, size: AppSizes.iconS, color: context.tokens.star),
              Text(
                formatRating(average),
                style: context.textStyles.labelMedium,
                semanticsLabel: 'Note ${formatRating(average)} sur 5',
              ),
              Expanded(
                child: Text(['', '${vehicle.ratingCount} avis', if (place.isNotEmpty) place].join(' · ').trimLeft(), style: details),
              ),
            ],
          ),
      ],
    );
  }
}

/// « Caractéristiques »: up to four tiles.
class _Specs extends StatelessWidget {
  const _Specs({required this.vehicle});

  final CatalogVehicle vehicle;

  @override
  Widget build(BuildContext context) => IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: AppSpacing.s8,
          children: [
            if (vehicle.seats case final seats?) _SpecTile(icon: AppIcons.places, label: '$seats places'),
            if (vehicle.transmission case final transmission?)
              _SpecTile(icon: AppIcons.boite, label: transmission.label),
            if (vehicle.energy case final energy?) _SpecTile(icon: AppIcons.carburant, label: energy.label),
            if (vehicle.equipment.contains('AIR_CONDITIONING'))
              const _SpecTile(icon: AppIcons.clim, label: 'Climatisée'),
          ],
        ),
      );
}

class _SpecTile extends StatelessWidget {
  const _SpecTile({required this.icon, required this.label});

  final String icon;
  final String label;

  @override
  Widget build(BuildContext context) => Expanded(
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.s12, horizontal: AppSpacing.s4),
          decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderM),
          child: Column(
            spacing: AppSpacing.s6,
            children: [
              AppIcon(icon, color: context.colors.onSurface),
              // A larger system font shrinks the word instead of cutting it.
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(label, style: context.textStyles.labelSmall?.copyWith(color: context.tokens.neutral)),
              ),
            ],
          ),
        ),
      );
}

/// « Propriétaire ». The first name only, and no response time: the API sends
/// neither (D-091).
class _Owner extends StatelessWidget {
  const _Owner({required this.firstName});

  final String firstName;

  @override
  Widget build(BuildContext context) => Row(
        spacing: AppSpacing.s12,
        children: [
          InitialsAvatar(firstName.isEmpty ? '?' : firstName.characters.first.toUpperCase(), large: true),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: AppSpacing.s2,
              children: [
                Text(firstName.isEmpty ? 'Propriétaire' : firstName, style: context.textStyles.labelLarge),
                Row(
                  spacing: AppSpacing.s4,
                  children: [
                    AppIcon(AppIcons.shieldCheck, size: AppSizes.iconS, color: context.colors.primary),
                    Expanded(
                      child: Text('Identité vérifiée avant la mise en ligne', style: context.textStyles.bodySmall),
                    ),
                  ],
                ),
                Text('Échanges via la messagerie Wayicar', style: context.textStyles.bodySmall),
              ],
            ),
          ),
          OutlinedButton(
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(AppSizes.writeButtonWidth, AppSizes.minTouchTarget),
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s20),
              textStyle: context.textStyles.labelMedium,
            ),
            onPressed: () => showComingSoon(context),
            child: const Text('Écrire'),
          ),
        ],
      );
}

/// One line of « Bon à savoir ».
class _Fact extends StatelessWidget {
  const _Fact({required this.icon, required this.title, required this.text});

  final String icon;
  final String title;
  final String? text;

  @override
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: AppSpacing.s12,
        children: [
          AppIcon(icon, size: AppSizes.menuIcon, color: context.colors.onSurface),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: AppSpacing.s2,
              children: [
                Text(title, style: context.textStyles.labelMedium),
                if (text case final text?) Text(text, style: context.textStyles.bodySmall),
              ],
            ),
          ),
        ],
      );
}
