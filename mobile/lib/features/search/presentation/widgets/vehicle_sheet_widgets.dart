import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_map.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../vehicles/domain/vehicle_codes.dart';
import '../../../vehicles/domain/vehicle_records.dart';
import '../../../vehicles/domain/vehicle_time.dart';
import '../../domain/search_criteria.dart';
import '../catalog_vehicle_controller.dart';
import '../search_labels.dart';
import 'search_map_view.dart';

/// Swipeable photos with a « 2 / 8 » counter.
class PhotoGallery extends StatefulWidget {
  const PhotoGallery({super.key, required this.urls, required this.title, this.overlay = const []});

  final List<String> urls;
  final String title;

  /// Buttons laid on top (back, favourite).
  final List<Widget> overlay;

  @override
  State<PhotoGallery> createState() => _PhotoGalleryState();
}

class _PhotoGalleryState extends State<PhotoGallery> {
  int _page = 0;

  @override
  Widget build(BuildContext context) {
    final urls = widget.urls.isEmpty ? const <String?>[null] : widget.urls;
    return SizedBox(
      height: AppSizes.galleryHeight,
      child: Stack(
        children: [
          PageView.builder(
            itemCount: urls.length,
            onPageChanged: (page) => setState(() => _page = page),
            itemBuilder: (_, index) => NetworkPhoto(
              url: urls[index],
              height: AppSizes.galleryHeight,
              semanticLabel: 'Photo ${index + 1} sur ${urls.length} : ${widget.title}',
            ),
          ),
          if (urls.length > 1)
            Positioned(
              right: AppSpacing.s12,
              bottom: AppSpacing.s12,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s8, vertical: AppSpacing.s2),
                decoration: BoxDecoration(color: context.tokens.photoScrim, borderRadius: AppRadii.borderPlein),
                child: Text(
                  '${_page + 1} / ${urls.length}',
                  style: context.textStyles.labelSmall?.copyWith(color: context.colors.onInverseSurface),
                ),
              ),
            ),
          ...widget.overlay,
        ],
      ),
    );
  }
}

/// Round light button laid on the gallery (back).
class PhotoIconButton extends StatelessWidget {
  const PhotoIconButton({super.key, required this.tooltip, required this.icon, required this.onPressed});

  final String tooltip;
  final Widget icon;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: tooltip,
        onPressed: onPressed,
        style: IconButton.styleFrom(
          backgroundColor: context.tokens.photoButton,
          fixedSize: const Size.square(AppSizes.photoButton),
          minimumSize: const Size.square(AppSizes.photoButton),
        ),
        icon: icon,
      );
}

/// Label / value lines (characteristics, conditions).
class FactGrid extends StatelessWidget {
  const FactGrid({super.key, required this.facts});

  final List<(String, String)> facts;

  @override
  Widget build(BuildContext context) => Column(
        children: [
          for (final (label, value) in facts)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: Text(label, style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted))),
                  AppSpacing.gap12,
                  Expanded(child: Text(value, style: context.textStyles.labelMedium, textAlign: TextAlign.end)),
                ],
              ),
            ),
        ],
      );
}

/// The MFC-03E quote of the chosen dates, line by line.
class QuoteBreakdown extends StatelessWidget {
  const QuoteBreakdown({super.key, required this.quote, required this.dailyPrice});

  final VehicleQuote quote;
  final int? dailyPrice;

  @override
  Widget build(BuildContext context) {
    final days = '${quote.days} jour${quote.days > 1 ? 's' : ''}';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (!quote.available) ...[
          FailureMessage(
            'Non disponible sur ces dates : ${quote.unavailableReasons.map(renterUnavailableReason).join(', ')}.',
          ),
          AppSpacing.gap12,
        ],
        _Line(dailyPrice == null ? 'Location ($days)' : '${formatFcfa(dailyPrice!)} × $days', formatFcfa(quote.baseAmount)),
        if (quote.promotionDiscount > 0) _Line('Promotion', '-${formatFcfa(quote.promotionDiscount)}'),
        if (quote.longDurationDiscount > 0)
          _Line('Réduction longue durée (${quote.longDurationDiscountPercent} %)', '-${formatFcfa(quote.longDurationDiscount)}'),
        if (quote.optionsAmount > 0) _Line('Options', formatFcfa(quote.optionsAmount)),
        const Divider(),
        _Line('Total', formatFcfa(quote.totalAmount), emphasised: true),
        if (quote.includedKm != null)
          Text('${quote.includedKm} km inclus', style: context.textStyles.bodySmall),
        AppSpacing.gap4,
        Text(
          'Frais de service et caution précisés à l’étape suivante.',
          style: context.textStyles.bodySmall,
        ),
      ],
    );
  }
}

class _Line extends StatelessWidget {
  const _Line(this.label, this.value, {this.emphasised = false});

  final String label;
  final String value;
  final bool emphasised;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
        child: Row(
          children: [
            Expanded(child: Text(label, style: emphasised ? context.textStyles.labelLarge : context.textStyles.bodyMedium)),
            Text(value, style: emphasised ? context.tokens.price : context.textStyles.bodyMedium),
          ],
        ),
      );
}

/// Static map of the approximate area: a circle, never a pin (MFC-04D §6).
class ApproximateAreaMap extends ConsumerWidget {
  const ApproximateAreaMap({super.key, required this.point});

  final GeoPoint point;

  /// Radius of the public grid cell (≈ 1,1 km).
  static const _areaRadiusMeters = 1100.0;
  static const _zoom = 13.0;

  @override
  Widget build(BuildContext context, WidgetRef ref) => ClipRRect(
        borderRadius: AppRadii.borderL,
        child: SizedBox(
          height: AppSizes.miniMapHeight,
          child: FlutterMap(
            options: MapOptions(
              initialCenter: toLatLng(point),
              initialZoom: _zoom,
              interactionOptions: const InteractionOptions(flags: InteractiveFlag.none),
            ),
            children: [
              ref.watch(mapTileLayerProvider),
              CircleLayer(circles: [
                CircleMarker(
                  point: toLatLng(point),
                  radius: _areaRadiusMeters,
                  useRadiusInMeter: true,
                  color: context.tokens.mapArea,
                  borderColor: context.colors.primary,
                  borderStrokeWidth: AppSizes.borderWidth,
                ),
              ]),
              const MapAttribution(),
            ],
          ),
        ),
      );
}

/// Public availability (MFC-03D), month by month in the vehicle's zone.
class PublicCalendar extends ConsumerWidget {
  const PublicCalendar({super.key, required this.vehicleId, required this.timezone});

  final String vehicleId;
  final String timezone;

  static const _weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  static const _weekdayNames = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final key = (vehicleId: vehicleId, timezone: timezone);
    final state = ref.watch(publicCalendarProvider(key));
    final controller = ref.read(publicCalendarProvider(key).notifier);
    final today = controller.today;
    final offset = DateTime(state.year, state.month).weekday - 1;
    final days = daysInMonth(state.year, state.month);
    final cells = [for (var i = 0; i < offset; i++) null, for (var day = 1; day <= days; day++) day];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            IconButton(
              tooltip: 'Mois précédent',
              onPressed: controller.canGoBack ? () => controller.showMonth(-1) : null,
              icon: const AppIcon(AppIcons.chevronLeft),
            ),
            Expanded(
              child: Text(formatMonth(state.year, state.month), textAlign: TextAlign.center, style: context.textStyles.titleMedium),
            ),
            IconButton(
              tooltip: 'Mois suivant',
              onPressed: controller.canGoForward ? () => controller.showMonth(1) : null,
              icon: const AppIcon(AppIcons.chevronRight),
            ),
          ],
        ),
        Row(
          children: [
            for (var i = 0; i < _weekdays.length; i++)
              Expanded(
                child: Semantics(
                  label: _weekdayNames[i],
                  excludeSemantics: true,
                  child: Text(_weekdays[i], textAlign: TextAlign.center, style: context.textStyles.labelSmall),
                ),
              ),
          ],
        ),
        AppSpacing.gap4,
        for (var row = 0; row * 7 < cells.length; row++)
          Row(
            children: [
              for (var column = 0; column < 7; column++)
                Expanded(
                  child: _DayCell(
                    year: state.year,
                    month: state.month,
                    day: row * 7 + column < cells.length ? cells[row * 7 + column] : null,
                    today: today,
                    busy: state.busyDays,
                  ),
                ),
            ],
          ),
        AppSpacing.gap8,
        if (state.availability case AsyncError(:final error))
          FailureMessage(error is AppFailure ? error.message : AppFailure.unknownMessage)
        else if (state.availability.isLoading)
          const LinearProgressIndicator()
        else
          const Wrap(
            spacing: AppSpacing.s8,
            children: [
              StatusBadge(label: 'Disponible', tone: StatusTone.success),
              StatusBadge(label: 'Indisponible', tone: StatusTone.neutral),
            ],
          ),
      ],
    );
  }
}

class _DayCell extends StatelessWidget {
  const _DayCell({required this.year, required this.month, required this.day, required this.today, required this.busy});

  final int year;
  final int month;
  final int? day;
  final DateTime today;
  final Set<int> busy;

  @override
  Widget build(BuildContext context) {
    final value = day;
    if (value == null) return const SizedBox(height: AppSizes.calendarDay);
    final date = DateTime(year, month, value);
    final past = date.isBefore(today);
    final isBusy = busy.contains(value);
    final (background, foreground) = isBusy
        ? toneColors(context, StatusTone.neutral)
        : past
            ? (context.colors.surface, context.tokens.textMuted)
            : toneColors(context, StatusTone.success);
    final status = past ? 'passé' : (isBusy ? 'indisponible' : 'disponible');
    return Padding(
      padding: const EdgeInsets.all(AppSpacing.s2),
      child: Semantics(
        label: '${formatDay(date)}, $status',
        excludeSemantics: true,
        child: Container(
          height: AppSizes.calendarDay,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: background,
            borderRadius: AppRadii.borderS,
            border: date == today ? Border.all(color: context.colors.primary, width: AppSizes.focusBorderWidth) : null,
          ),
          child: Text(
            '$value',
            style: context.textStyles.labelMedium?.copyWith(
              color: foreground,
              decoration: isBusy ? TextDecoration.lineThrough : null,
            ),
          ),
        ),
      ),
    );
  }
}
