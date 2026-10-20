import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_codes.dart';

/// A listing photo from the network, with a neutral placeholder (3G: the
/// placeholder shows until it arrives, and when it fails).
class VehiclePhotoImage extends StatelessWidget {
  const VehiclePhotoImage({super.key, required this.url, this.height = AppSizes.vehiclePhotoHeight, this.width});

  final String? url;
  final double height;
  final double? width;

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(
      height: height,
      width: width,
      color: context.tokens.surfaceMuted,
      alignment: Alignment.center,
      child: AppIcon(AppIcons.car, size: AppSizes.iconL, color: context.tokens.iconMuted),
    );
    final source = url;
    if (source == null || source.isEmpty) return placeholder;
    final pixels = (height * MediaQuery.devicePixelRatioOf(context)).round();
    return Image.network(
      source,
      height: height,
      width: width ?? double.infinity,
      fit: BoxFit.cover,
      cacheHeight: pixels,
      loadingBuilder: (context, child, progress) => progress == null ? child : placeholder,
      errorBuilder: (context, _, _) => placeholder,
    );
  }
}

class VehicleStatusBadge extends StatelessWidget {
  const VehicleStatusBadge(this.status, {super.key});

  final VehicleStatus status;

  @override
  Widget build(BuildContext context) => StatusBadge(label: status.label, tone: status.tone);
}

/// « Mes véhicules » item, after the Figma « Carte véhicule » (photo on top,
/// title, details, price per day) with the listing status.
class VehicleCard extends StatelessWidget {
  const VehicleCard({super.key, required this.vehicle, required this.onTap});

  final VehicleSummary vehicle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final price = vehicle.dailyPrice;
    final details = [vehicle.plateNumber, ?vehicle.city].where((part) => part.isNotEmpty).join(' · ');
    return Material(
      color: context.colors.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadii.borderL,
        side: BorderSide(color: context.tokens.divider),
      ),
      child: InkWell(
        onTap: onTap,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Stack(
              children: [
                VehiclePhotoImage(url: vehicle.mainPhotoUrl),
                Positioned(
                  top: AppSpacing.s12,
                  left: AppSpacing.s12,
                  child: VehicleStatusBadge(vehicle.status),
                ),
              ],
            ),
            Padding(
              padding: AppSpacing.screenPadding,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(vehicle.title, style: context.textStyles.titleMedium),
                  AppSpacing.gap4,
                  Text(details, style: context.textStyles.bodySmall),
                  AppSpacing.gap8,
                  Text.rich(
                    TextSpan(children: [
                      TextSpan(
                        text: price == null ? 'Prix à définir' : formatFcfa(price),
                        style: context.tokens.price,
                      ),
                      if (price != null) TextSpan(text: ' / jour', style: context.textStyles.bodySmall),
                    ]),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// What Wayicar decided and why (changes requested, refused, suspended).
class DecisionBanner extends StatelessWidget {
  const DecisionBanner({super.key, required this.vehicle, this.onRenewDocuments});

  final Vehicle vehicle;
  final VoidCallback? onRenewDocuments;

  @override
  Widget build(BuildContext context) {
    final decision = vehicle.decision;
    final (title, tone, advice) = switch (vehicle.status) {
      VehicleStatus.changesRequested => (
          'Corrections demandées',
          StatusTone.warning,
          'Corrigez les points signalés puis soumettez à nouveau votre annonce.',
        ),
      VehicleStatus.rejected => (
          'Annonce refusée',
          StatusTone.danger,
          'Corrigez puis soumettez à nouveau, ou archivez l’annonce.',
        ),
      VehicleStatus.suspended when decision?.documentsExpired ?? false => (
          'Annonce suspendue',
          StatusTone.danger,
          'Déposez le nouveau document : l’annonce revient en ligne dès sa validation.',
        ),
      VehicleStatus.suspended => (
          'Annonce suspendue',
          StatusTone.danger,
          'Contactez le support Wayicar pour en savoir plus.',
        ),
      VehicleStatus.pendingReview => (
          'En cours de validation',
          StatusTone.info,
          'L’équipe Wayicar vérifie votre annonce. La fiche, les photos et les tarifs sont figés '
              'pendant la vérification ; vous pouvez encore mettre à jour vos documents.',
        ),
      _ => (null, StatusTone.neutral, null),
    };
    if (title == null) return const SizedBox.shrink();
    final (background, foreground) = toneColors(context, tone);
    return Semantics(
      container: true,
      liveRegion: true,
      child: Container(
        width: double.infinity,
        padding: AppSpacing.screenPadding,
        decoration: BoxDecoration(color: background, borderRadius: AppRadii.borderM),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: context.textStyles.labelLarge?.copyWith(color: foreground)),
            if (decision?.message case final message?) ...[
              AppSpacing.gap4,
              Text(message, style: context.textStyles.bodyMedium?.copyWith(color: foreground)),
            ],
            if (decision?.comment case final comment? when comment.isNotEmpty) ...[
              AppSpacing.gap8,
              Text('« $comment »', style: context.textStyles.bodyMedium?.copyWith(color: foreground)),
            ],
            if (advice != null) ...[
              AppSpacing.gap8,
              Text(advice, style: context.textStyles.bodySmall?.copyWith(color: foreground)),
            ],
            if (onRenewDocuments != null && (decision?.documentsExpired ?? false)) ...[
              AppSpacing.gap8,
              TextButton(onPressed: onRenewDocuments, child: const Text('Déposer le nouveau document')),
            ],
          ],
        ),
      ),
    );
  }
}

/// « Ce qu'il reste à faire » before submitting (readiness).
class ReadinessChecklist extends StatelessWidget {
  const ReadinessChecklist({super.key, required this.readiness, required this.onOpen});

  final Readiness readiness;
  final ValueChanged<VehicleSection> onOpen;

  @override
  Widget build(BuildContext context) {
    final todo = readiness.todo;
    if (readiness.ready && todo.isEmpty) {
      return Row(
        children: [
          Icon(Icons.check_circle, color: context.colors.primary, size: AppSizes.iconM),
          AppSpacing.gap8,
          Expanded(
            child: Text('Votre annonce est complète : soumettez-la à validation.', style: context.textStyles.bodyMedium),
          ),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final item in todo)
          InkWell(
            onTap: () => onOpen(item.section),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget),
              child: Row(
                children: [
                  Icon(Icons.radio_button_unchecked, size: AppSizes.iconS, color: context.tokens.warning),
                  AppSpacing.gap8,
                  Expanded(child: Text(item.label, style: context.textStyles.bodyMedium)),
                  AppIcon(AppIcons.chevronRight, size: AppSizes.iconS, color: context.tokens.iconMuted),
                ],
              ),
            ),
          ),
        for (final line in readiness.waiting)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: AppSpacing.s8),
            child: Row(
              children: [
                AppIcon(AppIcons.clock, size: AppSizes.iconS, color: context.tokens.info),
                AppSpacing.gap8,
                Expanded(child: Text(line, style: context.textStyles.bodyMedium)),
              ],
            ),
          ),
      ],
    );
  }
}

/// One-line summary of a section on the detail screen.
String sectionSummary(Vehicle vehicle, VehicleSection section) => switch (section) {
      VehicleSection.identity => [vehicle.plateNumber, ?vehicle.version].join(' · '),
      VehicleSection.characteristics => [
          if (vehicle.category case final category?) categoryLabel(category),
          ?vehicle.energy?.label,
          ?vehicle.transmission?.label,
        ].join(' · '),
      VehicleSection.equipment => _countLabel(vehicle.equipment.length, 'équipement', 'équipements') +
          (vehicle.options.isEmpty ? '' : ' · ${_countLabel(vehicle.options.length, 'option', 'options')}'),
      VehicleSection.location => vehicle.location.shortLabel,
      VehicleSection.pricing =>
        vehicle.pricing.dailyPrice == null ? 'À définir' : '${formatFcfa(vehicle.pricing.dailyPrice!)} / jour',
      VehicleSection.photos => '${vehicle.countedPhotos.length} / ${vehicle.readiness.minPhotos} minimum',
      VehicleSection.documents => vehicle.requiredDocuments.any((document) => document.validity.needsAction)
          ? 'À compléter'
          : 'À jour',
    };

String _countLabel(int count, String one, String many) => '$count ${count > 1 ? many : one}';
