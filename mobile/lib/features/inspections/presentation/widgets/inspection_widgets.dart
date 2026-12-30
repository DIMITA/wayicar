import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/photo_slot.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../data/inspections_providers.dart';
import '../../domain/inspection.dart';
import '../../domain/inspection_rules.dart';

enum StatusTone { success, warning, neutral }

/// Rounded card with a round badge (« Code validé » on screen 17, « Location
/// terminée » on screens 18 and 26).
class StatusCard extends StatelessWidget {
  const StatusCard({
    super.key,
    required this.title,
    this.subtitle,
    this.tone = StatusTone.success,
    this.large = false,
  });

  final String title;
  final String? subtitle;
  final StatusTone tone;

  /// Bigger badge and title, without background (screens 18 and 26).
  final bool large;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    final isWarning = tone == StatusTone.warning;
    final (accent, soft, titleColor) = switch (tone) {
      StatusTone.success => (context.colors.primary, tokens.brandSoft, context.colors.onPrimaryContainer),
      StatusTone.warning => (tokens.warning, tokens.warningSoft, tokens.warning),
      StatusTone.neutral => (tokens.neutral, tokens.neutralSoft, context.colors.onSurface),
    };
    final content = Row(
      children: [
        CircleAvatar(
          radius: (large ? AppSizes.statusPastilleLarge : AppSizes.statusPastilleSmall) / 2,
          backgroundColor: large ? soft : accent,
          child: AppIcon(
            isWarning ? AppIcons.alerte : AppIcons.check,
            size: switch ((large, isWarning)) {
              (true, true) => AppSizes.returnAlertIcon,
              (true, false) => AppSizes.returnCheckIcon,
              _ => AppSizes.iconLine,
            },
            color: large ? accent : context.colors.onPrimary,
          ),
        ),
        AppSpacing.gap12,
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: large
                    ? context.textStyles.titleLarge
                    : context.textStyles.labelMedium?.copyWith(color: titleColor),
              ),
              if (subtitle case final text?) ...[
                AppSpacing.gap2,
                Text(
                  text,
                  style: context.textStyles.bodySmall?.copyWith(
                    color: large ? (isWarning ? tokens.warning : null) : tokens.neutral,
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
    if (large) return content;
    return Container(
      padding: const EdgeInsets.all(AppSpacing.s12),
      decoration: BoxDecoration(color: soft, borderRadius: AppRadii.borderM),
      child: content,
    );
  }
}

/// A proof from the API: the file is fetched with the session.
class PrivatePhoto extends ConsumerWidget {
  const PrivatePhoto({super.key, required this.url, this.semanticLabel, this.height});

  final String url;
  final String? semanticLabel;
  final double? height;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bytes = ref.watch(inspectionMediaBytesProvider(url));
    final placeholder = Container(
      height: height,
      color: context.tokens.surfaceMuted,
      alignment: Alignment.center,
      child: bytes.isLoading
          ? const SizedBox.square(
              dimension: AppSizes.progressIndicatorSize,
              child: CircularProgressIndicator(strokeWidth: AppSizes.progressIndicatorStroke),
            )
          : Icon(Icons.image_not_supported_outlined, color: context.tokens.iconMuted),
    );
    return switch (bytes) {
      AsyncData(:final value) => Image.memory(
          value,
          height: height,
          width: double.infinity,
          fit: BoxFit.cover,
          semanticLabel: semanticLabel,
          excludeFromSemantics: semanticLabel == null,
          errorBuilder: (_, _, _) => placeholder,
        ),
      _ => placeholder,
    };
  }
}

/// One tile of the guided grid (screen 17): the photo with a check, the
/// photo waiting to be sent, or a dashed slot to take it.
class ZoneTile extends StatelessWidget {
  const ZoneTile({
    super.key,
    required this.zone,
    this.media,
    this.pendingPath,
    this.onTap,
  });

  final InspectionZone zone;
  final InspectionMedia? media;
  final String? pendingPath;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    final Widget body;
    if (media case final sent?) {
      body = _Badged(
        badge: CircleAvatar(
          radius: AppSizes.inspectionPhotoBadge / 2,
          backgroundColor: context.colors.primary,
          child: AppIcon(AppIcons.check, size: AppSizes.inspectionPhotoCheck, color: context.colors.onPrimary),
        ),
        child: PrivatePhoto(url: sent.url, semanticLabel: 'Photo ${zone.label}'),
      );
    } else if (pendingPath case final path?) {
      body = _Badged(
        badge: Icon(Icons.schedule, size: AppSizes.inspectionPhotoBadge, color: tokens.warning),
        child: Image.file(
          File(path),
          fit: BoxFit.cover,
          semanticLabel: 'Photo ${zone.label} en attente d’envoi',
          errorBuilder: (_, _, _) => ColoredBox(color: tokens.surfaceMuted),
        ),
      );
    } else {
      body = PhotoSlot(label: zone.label, color: context.colors.surface, onTap: onTap);
    }
    return Semantics(
      button: onTap != null,
      label: media == null && pendingPath == null ? 'Photographier : ${zone.label}' : null,
      child: AspectRatio(
        aspectRatio: 1,
        child: ClipRRect(
          borderRadius: AppRadii.borderS,
          child: Material(
            color: Colors.transparent,
            child: body is PhotoSlot ? body : InkWell(onTap: onTap, child: body),
          ),
        ),
      ),
    );
  }
}

class _Badged extends StatelessWidget {
  const _Badged({required this.badge, required this.child});

  final Widget badge;
  final Widget child;

  @override
  Widget build(BuildContext context) => Stack(
        fit: StackFit.expand,
        children: [
          child,
          Positioned(
            top: AppSpacing.s4,
            right: AppSpacing.s4,
            child: DecoratedBox(
              decoration: BoxDecoration(color: context.colors.surface, shape: BoxShape.circle),
              child: badge,
            ),
          ),
        ],
      );
}

/// The guided zones, four per row as on screen 17.
class ZoneGrid extends StatelessWidget {
  const ZoneGrid({
    super.key,
    required this.zones,
    required this.photos,
    required this.pending,
    required this.onTap,
  });

  final List<InspectionZone> zones;
  final Map<InspectionZone, InspectionMedia> photos;
  final Map<InspectionZone, String> pending;
  final ValueChanged<InspectionZone>? onTap;

  static const _columns = 4;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, constraints) {
          const gaps = AppSpacing.s8 * (_columns - 1);
          // Whole pixels, as drawn: 84 on a 393 wide screen.
          final side = ((constraints.maxWidth - gaps) / _columns).floorToDouble();
          return Wrap(
            spacing: AppSpacing.s8,
            runSpacing: AppSpacing.s8,
            children: [
              for (final zone in zones)
                SizedBox.square(
                  dimension: side,
                  child: ZoneTile(
                    zone: zone,
                    media: photos[zone],
                    pendingPath: pending[zone],
                    onTap: onTap == null ? null : () => onTap!(zone),
                  ),
                ),
            ],
          );
        },
      );
}

/// ¼ ½ ¾ Plein (screen 17), plus « Vide » for the return or when it is the
/// recorded level. Equal widths; the label shrinks at large text sizes.
class FuelLevelSelector extends StatelessWidget {
  const FuelLevelSelector({super.key, required this.selected, required this.onSelected, this.withEmpty = true});

  final FuelLevel? selected;
  final ValueChanged<FuelLevel>? onSelected;
  final bool withEmpty;

  @override
  Widget build(BuildContext context) => Row(
        spacing: AppSpacing.s8,
        children: [
          for (final level in FuelLevel.values)
            if (level != FuelLevel.empty || withEmpty || selected == FuelLevel.empty)
              Expanded(
                child: _FuelChip(
                  level: level,
                  selected: level == selected,
                  onTap: onSelected == null ? null : () => onSelected!(level),
                ),
              ),
        ],
      );
}

class _FuelChip extends StatelessWidget {
  const _FuelChip({required this.level, required this.selected, required this.onTap});

  final FuelLevel level;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    return Semantics(
      selected: selected,
      button: true,
      label: 'Carburant : ${level.label}',
      excludeSemantics: true,
      child: Material(
        color: selected ? colors.inverseSurface : colors.surface,
        shape: StadiumBorder(side: selected ? BorderSide.none : BorderSide(color: context.tokens.divider)),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Container(
            height: AppSizes.chipHeight,
            alignment: Alignment.centerLeft,
            padding: EdgeInsets.only(
              left: AppSpacing.s16 + (selected ? 0 : AppSizes.borderWidth),
              right: AppSpacing.s4,
            ),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text(
                level.label,
                style: context.textStyles.labelMedium?.copyWith(
                  color: selected ? colors.onInverseSurface : colors.onSurface,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class AccessoryChips extends StatelessWidget {
  const AccessoryChips({super.key, required this.catalog, required this.selected, required this.onChanged});

  final List<String> catalog;
  final List<String> selected;
  final ValueChanged<List<String>>? onChanged;

  @override
  Widget build(BuildContext context) => Wrap(
        spacing: AppSpacing.s8,
        runSpacing: AppSpacing.s8,
        children: [
          for (final code in catalog)
            SelectableChip(
              label: accessoryLabel(code),
              selected: selected.contains(code),
              onTap: onChanged == null
                  ? null
                  : () => onChanged!(
                        selected.contains(code)
                            ? selected.where((item) => item != code).toList()
                            : [...selected, code],
                      ),
            ),
        ],
      );
}

/// « Signaler une rayure ou un choc » (screen 17).
class DamageEntryCard extends StatelessWidget {
  const DamageEntryCard({super.key, required this.title, required this.subtitle, required this.onTap});

  final String title;
  final String subtitle;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    return Material(
      color: context.colors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadii.borderL,
        side: BorderSide(color: tokens.divider),
      ),
      child: InkWell(
        customBorder: const RoundedRectangleBorder(borderRadius: AppRadii.borderL),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.s16 + AppSizes.borderWidth,
            AppSpacing.s16 + AppSizes.borderWidth,
            AppSpacing.s12 + AppSizes.borderWidth,
            AppSpacing.s16 + AppSizes.borderWidth,
          ),
          child: Row(
            children: [
              AppIcon(AppIcons.alerte, size: AppSizes.menuIcon, color: context.colors.onSurface),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: context.textStyles.labelMedium),
                    AppSpacing.gap2,
                    Text(subtitle, style: context.textStyles.bodySmall),
                  ],
                ),
              ),
              AppSpacing.gap12,
              AppIcon(AppIcons.chevronRight, size: AppSizes.iconM, color: tokens.iconMuted),
            ],
          ),
        ),
      ),
    );
  }
}

class DamageTile extends StatelessWidget {
  const DamageTile({super.key, required this.damage, this.onWithdraw});

  final InspectionDamage damage;
  final VoidCallback? onWithdraw;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    return Container(
      padding: const EdgeInsets.all(AppSpacing.s12),
      decoration: BoxDecoration(color: tokens.warningSoft, borderRadius: AppRadii.borderM),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${damage.type.label} · ${damage.zone.label}', style: context.textStyles.labelLarge),
                AppSpacing.gap2,
                Text(damage.description, style: context.textStyles.bodySmall),
                if (damage.estimatedAmount case final amount?) ...[
                  AppSpacing.gap4,
                  Text('Montant estimé : ${formatFcfa(amount)}', style: context.textStyles.labelMedium),
                ],
              ],
            ),
          ),
          if (onWithdraw != null)
            IconButton(
              tooltip: 'Retirer ce dommage',
              onPressed: onWithdraw,
              icon: Icon(Icons.delete_outline, color: tokens.danger),
            ),
        ],
      ),
    );
  }
}

/// Departure / return table of screens 18 and 26, in its card.
class ComparisonTable extends StatelessWidget {
  const ComparisonTable({super.key, required this.report, required this.photoCount, this.includedKm});

  final InspectionReport report;

  /// Required zones photographed at departure and return.
  final (int, int) photoCount;
  final int? includedKm;

  @override
  Widget build(BuildContext context) {
    final mileage = report.item(ComparisonItem.mileage);
    final fuel = report.item(ComparisonItem.fuel);
    final photos = report.item(ComparisonItem.photos);
    // Figma draws the table tighter when there are fees.
    final hasFees = report.lines.isNotEmpty;
    final valueWidth = hasFees ? AppSizes.comparisonFeesWidth : AppSizes.comparisonWidth;
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: AppSpacing.s16,
        vertical: hasFees ? AppSpacing.s8 : AppSpacing.s12,
      ),
      decoration: BoxDecoration(
        color: context.colors.surface,
        borderRadius: AppRadii.borderL,
        border: Border.all(color: context.tokens.divider),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _ComparisonHeader(valueWidth: valueWidth),
          if (mileage != null)
            _ComparisonRow(
              label: 'Kilométrage',
              checkIn: _km(mileage.checkIn),
              checkOut: _km(mileage.checkOut),
              alert: mileage.significant,
              note: mileageSummary(report, includedKm: includedKm),
              valueWidth: valueWidth,
            ),
          if (fuel != null)
            _ComparisonRow(
              label: 'Carburant',
              checkIn: fuelLabel(fuel.checkIn),
              checkOut: fuelLabel(fuel.checkOut),
              alert: fuel.significant,
              note: fuelSummary(report),
              valueWidth: valueWidth,
            ),
          if (photos != null)
            _ComparisonRow(
              label: 'Photos',
              checkIn: '${photoCount.$1} / ${photos.checkIn}',
              checkOut: '${photoCount.$2} / ${photos.checkIn}',
              alert: photos.significant,
              valueWidth: valueWidth,
            ),
        ],
      ),
    );
  }

  static String _km(Object? value) => value is num ? formatThousands(value.toInt()) : '—';
}

class _ComparisonHeader extends StatelessWidget {
  const _ComparisonHeader({required this.valueWidth});

  final double valueWidth;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.s10),
        child: _ComparisonLine(
          label: null,
          checkIn: 'Départ',
          checkOut: 'Retour',
          valueStyle: context.textStyles.labelSmall,
          valueWidth: valueWidth,
        ),
      );
}

class _ComparisonRow extends StatelessWidget {
  const _ComparisonRow({
    required this.label,
    required this.checkIn,
    required this.checkOut,
    required this.valueWidth,
    this.alert = false,
    this.note,
  });

  final String label;
  final String checkIn;
  final String checkOut;
  final double valueWidth;
  final bool alert;
  final String? note;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.s10),
        decoration: BoxDecoration(border: Border(top: BorderSide(color: context.tokens.divider))),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _ComparisonLine(
              label: label,
              checkIn: checkIn,
              checkOut: checkOut,
              valueStyle: context.textStyles.bodyMedium,
              valueWidth: valueWidth,
              mark: Semantics(
                label: alert ? 'Écart' : 'Conforme',
                child: AppIcon(
                  alert ? AppIcons.alerte : AppIcons.check,
                  size: AppSizes.iconLine,
                  color: alert ? context.tokens.warning : context.colors.primary,
                ),
              ),
            ),
            if (note case final text?) ...[
              AppSpacing.gap2,
              Text(
                text,
                style: context.textStyles.bodySmall?.copyWith(color: alert ? context.tokens.warning : null),
              ),
            ],
          ],
        ),
      );
}

class _ComparisonLine extends StatelessWidget {
  const _ComparisonLine({
    required this.label,
    required this.checkIn,
    required this.checkOut,
    required this.valueStyle,
    required this.valueWidth,
    this.mark,
  });

  final String? label;
  final String checkIn;
  final String checkOut;
  final TextStyle? valueStyle;
  final double valueWidth;
  final Widget? mark;

  @override
  Widget build(BuildContext context) {
    Widget value(String text) => SizedBox(
          width: valueWidth,
          child: FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerRight,
            child: Text(text, style: valueStyle),
          ),
        );
    return Row(
      spacing: AppSpacing.s8,
      children: [
        Expanded(child: label == null ? const SizedBox.shrink() : Text(label!, style: context.textStyles.labelMedium)),
        value(checkIn),
        value(checkOut),
        SizedBox.square(dimension: AppSizes.iconLine, child: mark),
      ],
    );
  }
}

/// A label and an amount, the label taking the room it needs (screen 26).
class FeeRow extends StatelessWidget {
  const FeeRow(this.label, this.amount, {super.key, this.emphasised = false, this.amountStyle});

  static const _maxAmountShare = 0.5;

  final String label;
  final String amount;

  /// « Total des frais »
  final bool emphasised;
  final TextStyle? amountStyle;

  @override
  Widget build(BuildContext context) {
    final style = emphasised ? context.textStyles.labelMedium : context.textStyles.bodyMedium;
    return LayoutBuilder(
      builder: (context, constraints) => Row(
        children: [
          Expanded(child: Text(label, style: style?.copyWith(color: context.tokens.neutral))),
          AppSpacing.gap12,
          ConstrainedBox(
            constraints: BoxConstraints(maxWidth: constraints.maxWidth * _maxAmountShare),
            child: FittedBox(fit: BoxFit.scaleDown, child: Text(amount, style: amountStyle ?? style)),
          ),
        ],
      ),
    );
  }
}

/// A reason typed by the user, null when the sheet is closed.
Future<String?> showReasonSheet(
  BuildContext context, {
  required String title,
  required String message,
  required String confirmLabel,
  String hint = 'Expliquez en quelques mots',
  int minLength = 3,
}) =>
    showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => _ReasonSheet(
        title: title,
        message: message,
        confirmLabel: confirmLabel,
        hint: hint,
        minLength: minLength,
      ),
    );

class _ReasonSheet extends StatefulWidget {
  const _ReasonSheet({
    required this.title,
    required this.message,
    required this.confirmLabel,
    required this.hint,
    required this.minLength,
  });

  final String title;
  final String message;
  final String confirmLabel;
  final String hint;
  final int minLength;

  @override
  State<_ReasonSheet> createState() => _ReasonSheetState();
}

class _ReasonSheetState extends State<_ReasonSheet> {
  final _reason = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  void _send() {
    final text = _reason.text.trim();
    if (text.length < widget.minLength) {
      setState(() => _error = 'Indiquez la raison en quelques mots.');
      return;
    }
    Navigator.of(context).pop(text);
  }

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Padding(
          padding: EdgeInsets.fromLTRB(
            AppSpacing.screenMargin,
            0,
            AppSpacing.screenMargin,
            AppSpacing.s16 + MediaQuery.viewInsetsOf(context).bottom,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(widget.title, style: context.textStyles.titleMedium),
                AppSpacing.gap8,
                Text(widget.message, style: context.textStyles.bodyMedium),
                AppSpacing.gap16,
                AppTextField(
                  controller: _reason,
                  label: 'Raison',
                  hint: widget.hint,
                  maxLines: 4,
                  maxLength: 1000,
                  errorText: _error,
                ),
                AppSpacing.gap16,
                PrimaryButton(label: widget.confirmLabel, onPressed: _send),
              ],
            ),
          ),
        ),
      );
}

