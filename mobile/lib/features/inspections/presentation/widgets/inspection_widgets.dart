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
import '../../../../shared/widgets/selectable_chip.dart';
import '../../data/inspections_providers.dart';
import '../../domain/inspection.dart';
import '../../domain/inspection_rules.dart';

enum StatusTone { success, warning, neutral }

/// Rounded card with a round badge (« Code validé » on screen 17, « Location
/// terminée » on screen 18).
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

  /// Bigger badge and title, without background (screen 18).
  final bool large;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    final (accent, soft) = switch (tone) {
      StatusTone.success => (context.colors.primary, tokens.brandSoft),
      StatusTone.warning => (tokens.warning, tokens.warningSoft),
      StatusTone.neutral => (tokens.neutral, tokens.neutralSoft),
    };
    final pastille = large ? AppSizes.statusPastilleLarge : AppSizes.statusPastilleSmall;
    final content = Row(
      children: [
        Container(
          width: pastille,
          height: pastille,
          decoration: BoxDecoration(
            color: large ? soft : accent,
            shape: BoxShape.circle,
          ),
          child: Icon(
            tone == StatusTone.warning ? Icons.priority_high : Icons.check,
            size: large ? AppSizes.iconL : AppSizes.iconM,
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
                style: (large ? context.textStyles.headlineSmall : context.textStyles.labelLarge)
                    ?.copyWith(color: large ? null : context.colors.onPrimaryContainer),
              ),
              if (subtitle case final text?) ...[
                AppSpacing.gap2,
                Text(text, style: context.textStyles.bodySmall?.copyWith(color: tokens.textMuted)),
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
        badge: Icon(Icons.check_circle, size: AppSizes.inspectionPhotoBadge, color: context.colors.primary),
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
      body = CustomPaint(
        painter: _DashedBorder(color: context.colors.outline),
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.s4),
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.photo_camera_outlined, size: AppSizes.iconM, color: context.colors.primary),
                  AppSpacing.gap4,
                  Text(zone.label, style: context.textStyles.labelSmall, textAlign: TextAlign.center),
                ],
              ),
            ),
          ),
        ),
      );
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
            child: InkWell(onTap: onTap, child: body),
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

class _DashedBorder extends CustomPainter {
  const _DashedBorder({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = AppSizes.borderWidth;
    final outline = Path()
      ..addRRect(RRect.fromRectAndRadius(Offset.zero & size, const Radius.circular(AppRadii.s)));
    for (final metric in outline.computeMetrics()) {
      for (var distance = 0.0; distance < metric.length; distance += AppSizes.dashLength + AppSizes.dashGap) {
        canvas.drawPath(metric.extractPath(distance, distance + AppSizes.dashLength), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_DashedBorder oldDelegate) => oldDelegate.color != color;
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
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var start = 0; start < zones.length; start += _columns) {
      final slice = zones.sublist(start, (start + _columns).clamp(0, zones.length));
      rows.add(Row(
        children: [
          for (var i = 0; i < _columns; i++) ...[
            if (i > 0) AppSpacing.gap8,
            Expanded(
              child: i < slice.length
                  ? ZoneTile(
                      zone: slice[i],
                      media: photos[slice[i]],
                      pendingPath: pending[slice[i]],
                      onTap: onTap == null ? null : () => onTap!(slice[i]),
                    )
                  : const SizedBox.shrink(),
            ),
          ],
        ],
      ));
    }
    return Column(
      children: [
        for (var i = 0; i < rows.length; i++) ...[if (i > 0) AppSpacing.gap8, rows[i]],
      ],
    );
  }
}

/// ¼ ½ ¾ Plein (screen 17), plus « Vide » for the return. Equal widths; the
/// label shrinks rather than overflow at large text sizes.
class FuelLevelSelector extends StatelessWidget {
  const FuelLevelSelector({super.key, required this.selected, required this.onSelected});

  final FuelLevel? selected;
  final ValueChanged<FuelLevel>? onSelected;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    return Row(
      children: [
        for (final level in FuelLevel.values) ...[
          if (level != FuelLevel.values.first) AppSpacing.gap8,
          Expanded(
            child: Semantics(
              selected: level == selected,
              button: true,
              label: 'Carburant : ${level.label}',
              excludeSemantics: true,
              child: Material(
                color: level == selected ? colors.tertiary : colors.surface,
                shape: RoundedRectangleBorder(
                  borderRadius: AppRadii.borderPlein,
                  side: BorderSide(color: level == selected ? colors.tertiary : colors.outline),
                ),
                child: InkWell(
                  customBorder: const StadiumBorder(),
                  onTap: onSelected == null ? null : () => onSelected!(level),
                  child: SizedBox(
                    height: AppSizes.minTouchTarget,
                    child: Center(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s4),
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            level.label,
                            style: context.textStyles.labelLarge?.copyWith(
                              color: level == selected ? colors.onTertiary : colors.onSurface,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ],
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
        side: BorderSide(color: context.colors.outlineVariant),
      ),
      child: InkWell(
        customBorder: const RoundedRectangleBorder(borderRadius: AppRadii.borderL),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.s16),
          child: Row(
            children: [
              Icon(Icons.warning_amber_rounded, size: AppSizes.iconL, color: tokens.warning),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: context.textStyles.labelLarge),
                    AppSpacing.gap2,
                    Text(subtitle, style: context.textStyles.bodySmall?.copyWith(color: tokens.textMuted)),
                  ],
                ),
              ),
              AppSpacing.gap8,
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

/// Departure / return table of screens 18 and 26.
class ComparisonTable extends StatelessWidget {
  const ComparisonTable({super.key, required this.report, required this.photoCount});

  final InspectionReport report;

  /// Required zones photographed at departure and return.
  final (int, int) photoCount;

  @override
  Widget build(BuildContext context) {
    final mileage = report.item(ComparisonItem.mileage);
    final fuel = report.item(ComparisonItem.fuel);
    final photos = report.item(ComparisonItem.photos);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _ComparisonRow(
          label: '',
          checkIn: 'Départ',
          checkOut: 'Retour',
          header: true,
        ),
        if (mileage != null)
          _ComparisonRow(
            label: 'Kilométrage',
            checkIn: _km(mileage.checkIn),
            checkOut: _km(mileage.checkOut),
            alert: mileage.significant,
            note: mileageSummary(report),
          ),
        if (fuel != null)
          _ComparisonRow(
            label: 'Carburant',
            checkIn: fuelLabel(fuel.checkIn),
            checkOut: fuelLabel(fuel.checkOut),
            alert: fuel.significant,
            note: fuelSummary(report),
          ),
        if (photos != null)
          _ComparisonRow(
            label: 'Photos',
            checkIn: '${photoCount.$1} / ${photos.checkIn}',
            checkOut: '${photoCount.$2} / ${photos.checkIn}',
            alert: photos.significant,
          ),
      ],
    );
  }

  static String _km(Object? value) {
    final digits = (value as num?)?.toInt().toString() ?? '—';
    final buffer = StringBuffer();
    for (var i = 0; i < digits.length; i++) {
      final remaining = digits.length - i;
      if (i > 0 && remaining % 3 == 0) buffer.write(' ');
      buffer.write(digits[i]);
    }
    return buffer.toString();
  }
}

class _ComparisonRow extends StatelessWidget {
  const _ComparisonRow({
    required this.label,
    required this.checkIn,
    required this.checkOut,
    this.alert = false,
    this.header = false,
    this.note,
  });

  final String label;
  final String checkIn;
  final String checkOut;
  final bool alert;
  final bool header;
  final String? note;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    final style = header
        ? context.textStyles.labelSmall?.copyWith(color: tokens.textMuted)
        : context.textStyles.bodyMedium;
    Widget value(String text) => Expanded(
          flex: 2,
          child: Align(
            alignment: Alignment.centerRight,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(text, style: header ? style : context.textStyles.labelLarge),
            ),
          ),
        );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.s8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(flex: 3, child: Text(label, style: style)),
              value(checkIn),
              AppSpacing.gap8,
              value(checkOut),
              AppSpacing.gap8,
              SizedBox(
                width: AppSizes.iconM,
                child: header
                    ? null
                    : Icon(
                        alert ? Icons.error_outline : Icons.check,
                        size: AppSizes.iconM,
                        color: alert ? tokens.warning : context.colors.primary,
                        semanticLabel: alert ? 'Écart' : 'Conforme',
                      ),
              ),
            ],
          ),
          if (note case final text?) ...[
            AppSpacing.gap4,
            Text(text, style: context.textStyles.bodySmall?.copyWith(color: alert ? tokens.warning : tokens.textMuted)),
          ],
        ],
      ),
    );
  }
}

/// A label and an amount, the label taking the room it needs (screen 26).
class FeeRow extends StatelessWidget {
  const FeeRow(this.label, this.amount, {super.key, this.emphasised = false});

  final String label;
  final String amount;
  final bool emphasised;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Text(label, style: emphasised ? context.textStyles.labelLarge : context.textStyles.bodyMedium),
            ),
            AppSpacing.gap12,
            Flexible(
              child: Text(
                amount,
                textAlign: TextAlign.end,
                style: emphasised ? context.tokens.price : context.textStyles.labelLarge,
              ),
            ),
          ],
        ),
      );
}

/// Actions pinned under a scrolling screen. With a large system font on a
/// small phone they scroll within at most [maxHeightFraction] of the screen
/// instead of pushing the content out.
class ActionBar extends StatelessWidget {
  const ActionBar({super.key, required this.children});

  static const maxHeightFraction = 0.45;

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * maxHeightFraction),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.screenMargin,
            AppSpacing.s12,
            AppSpacing.screenMargin,
            AppSpacing.s8,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = 0; i < children.length; i++) ...[if (i > 0) AppSpacing.gap8, children[i]],
            ],
          ),
        ),
      );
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

