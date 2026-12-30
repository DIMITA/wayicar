import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';
import 'network_photo.dart';

/// Label on the left, value on the right (Figma 08 « Détail du prix », 11).
class SummaryRow extends StatelessWidget {
  const SummaryRow(this.label, this.value, {super.key, this.valueStyle});

  /// Last line of a price: « À payer ».
  const factory SummaryRow.total(String label, String value, {Key? key}) = _TotalRow;

  final String label;
  final String value;
  final TextStyle? valueStyle;

  TextStyle? labelStyleOf(BuildContext context) => context.textStyles.bodyMedium;

  TextStyle? valueStyleOf(BuildContext context) => valueStyle ?? context.textStyles.bodyMedium;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: double.infinity,
        // The value goes under a label too long to share its line.
        child: Wrap(
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          spacing: AppSpacing.s12,
          children: [
            Text(label, style: labelStyleOf(context)?.copyWith(color: context.tokens.neutral)),
            Text(value, style: valueStyleOf(context)),
          ],
        ),
      );
}

class _TotalRow extends SummaryRow {
  const _TotalRow(super.label, super.value, {super.key});

  @override
  TextStyle? labelStyleOf(BuildContext context) => context.textStyles.labelLarge;

  @override
  TextStyle? valueStyleOf(BuildContext context) => context.tokens.price;
}

/// « Départ », « Remise des clés » (Figma 08): icon, overline and value.
class IconDetail extends StatelessWidget {
  const IconDetail({super.key, required this.icon, required this.label, required this.value});

  final String icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          AppIcon(icon, color: context.tokens.textMuted),
          AppSpacing.gap12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: context.textStyles.labelSmall),
                Text(value, style: context.textStyles.bodyMedium),
              ],
            ),
          ),
        ],
      );
}

/// « Miniature »: a rounded vehicle photo.
class VehicleThumbnail extends StatelessWidget {
  const VehicleThumbnail(this.url, {super.key}) : _size = AppSizes.thumbnail, _radius = AppRadii.borderM;

  /// 64 × 48, in a summary (Figma 08c).
  const VehicleThumbnail.small(this.url, {super.key}) : _size = AppSizes.thumbnailSmall, _radius = AppRadii.borderS;

  /// 72 × 56, in the list of bookings (Figma 12).
  const VehicleThumbnail.medium(this.url, {super.key}) : _size = AppSizes.thumbnailMedium, _radius = AppRadii.borderM;

  /// 56 × 40, above a conversation (Figma 13b).
  const VehicleThumbnail.chat(this.url, {super.key}) : _size = AppSizes.thumbnailChat, _radius = AppRadii.borderS;

  /// 72 × 52, on the card of a current rental (Figma 21).
  const VehicleThumbnail.rental(this.url, {super.key}) : _size = AppSizes.thumbnailRental, _radius = AppRadii.borderS;

  final String? url;
  final Size _size;
  final BorderRadius _radius;

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: _radius,
        child: NetworkPhoto(url: url, width: _size.width, height: _size.height),
      );
}

/// Soft disc with a large icon, above a centred message (Figma 08b).
class StatusIllustration extends StatelessWidget {
  const StatusIllustration({super.key, required this.icon});

  final String icon;

  @override
  Widget build(BuildContext context) => Center(
        child: Container(
          width: AppSizes.statusIllustration,
          height: AppSizes.statusIllustration,
          alignment: Alignment.center,
          decoration: BoxDecoration(color: context.tokens.brandSoft, shape: BoxShape.circle),
          child: AppIcon(icon, size: AppSizes.statusIllustrationIcon, color: context.colors.primary),
        ),
      );
}

/// H1 and its lead, centred (Figma 08b, 10, 11).
class CentredHeading extends StatelessWidget {
  const CentredHeading({super.key, required this.title, required this.message});

  final String title;
  final String message;

  @override
  Widget build(BuildContext context) => Column(
        children: [
          Text(title, textAlign: TextAlign.center, style: context.textStyles.headlineMedium),
          AppSpacing.gap8,
          Text(
            message,
            textAlign: TextAlign.center,
            style: context.textStyles.bodyLarge?.copyWith(color: context.tokens.textMuted),
          ),
        ],
      );
}

/// Icon in a rounded square, before a title.
class IconTile extends StatelessWidget {
  const IconTile({super.key, required this.icon});

  final String icon;

  @override
  Widget build(BuildContext context) => Container(
        width: AppSizes.iconTile,
        height: AppSizes.iconTile,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: context.tokens.brandSoft, borderRadius: AppRadii.borderM),
        child: AppIcon(icon, size: AppSizes.menuIcon, color: context.colors.onPrimaryContainer),
      );
}
