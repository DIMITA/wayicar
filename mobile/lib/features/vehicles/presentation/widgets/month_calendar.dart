import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/dashed_outline.dart';
import '../../domain/vehicle_calendar.dart';
import '../../domain/vehicle_time.dart';

/// « Calendrier » (Figma 19): month, days, legend.
class MonthCalendar extends StatelessWidget {
  const MonthCalendar({
    super.key,
    required this.year,
    required this.month,
    required this.today,
    required this.days,
    required this.onPrevious,
    required this.onNext,
    required this.onFreeDay,
  });

  final int year;
  final int month;
  final DateTime today;

  /// By day of the month; the others are free.
  final Map<int, DayState> days;
  final VoidCallback? onPrevious;
  final VoidCallback? onNext;
  final ValueChanged<DateTime> onFreeDay;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              _MonthButton(tooltip: 'Mois précédent', icon: AppIcons.chevronLeft, onPressed: onPrevious),
              AppSpacing.gap8,
              Expanded(
                child: Text(
                  formatMonth(year, month),
                  textAlign: TextAlign.center,
                  style: context.textStyles.titleMedium,
                ),
              ),
              AppSpacing.gap8,
              _MonthButton(tooltip: 'Mois suivant', icon: AppIcons.chevronRight, onPressed: onNext),
            ],
          ),
          AppSpacing.gap12,
          _Grid(calendar: this),
          AppSpacing.gap12,
          _Legend(showMaintenance: days.containsValue(DayState.maintenance)),
        ],
      );
}

class _MonthButton extends StatelessWidget {
  const _MonthButton({required this.tooltip, required this.icon, required this.onPressed});

  final String tooltip;
  final String icon;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => SizedBox.square(
        dimension: AppSizes.minTouchTarget,
        child: IconButton(
          tooltip: tooltip,
          onPressed: onPressed,
          color: context.colors.onSurface,
          icon: AppIcon(icon),
        ),
      );
}

class _Grid extends StatelessWidget {
  const _Grid({required this.calendar});

  static const _columns = 7;
  static const _weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  static const _weekdayNames = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

  final MonthCalendar calendar;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, constraints) {
          // Whole pixels, as drawn: 41 on a 393 wide screen.
          final width = ((constraints.maxWidth - AppSpacing.s6 * (_columns - 1)) / _columns).floorToDouble();
          final offset = DateTime(calendar.year, calendar.month).weekday - 1;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: AppSpacing.s6,
                children: [
                  for (final (index, letter) in _weekdays.indexed)
                    SizedBox(
                      width: width,
                      child: Text(
                        letter,
                        semanticsLabel: _weekdayNames[index],
                        textAlign: TextAlign.center,
                        style: context.textStyles.labelSmall,
                      ),
                    ),
                ],
              ),
              AppSpacing.gap12,
              Wrap(
                spacing: AppSpacing.s6,
                runSpacing: AppSpacing.s6,
                children: [
                  for (var index = 0; index < offset; index++)
                    SizedBox(width: width, height: AppSizes.calendarDayHeight),
                  for (var day = 1; day <= daysInMonth(calendar.year, calendar.month); day++)
                    SizedBox(
                      width: width,
                      height: AppSizes.calendarDayHeight,
                      child: _Day(calendar: calendar, date: DateTime(calendar.year, calendar.month, day)),
                    ),
                ],
              ),
            ],
          );
        },
      );
}

class _Day extends StatelessWidget {
  const _Day({required this.calendar, required this.date});

  final MonthCalendar calendar;
  final DateTime date;

  @override
  Widget build(BuildContext context) {
    final state = calendar.days[date.day];
    final past = date.isBefore(calendar.today);
    final isFree = state == null && !past;
    final (background, foreground) = _colors(context, state);
    return Semantics(
      button: isFree,
      label: '${formatDay(date)}, ${state?.label ?? (past ? 'passé' : 'disponible')}',
      excludeSemantics: true,
      child: CustomPaint(
        foregroundPainter: state == DayState.requested
            ? DashedOutline(
                color: context.tokens.warning,
                radius: AppRadii.borderS,
                dash: AppSizes.pendingDashLength,
                gap: AppSizes.pendingDashGap,
              )
            : null,
        child: Material(
          color: background,
          shape: RoundedRectangleBorder(
            borderRadius: AppRadii.borderS,
            side: date == calendar.today
                ? BorderSide(color: context.colors.primary, width: AppSizes.focusBorderWidth)
                : BorderSide.none,
          ),
          child: InkWell(
            borderRadius: AppRadii.borderS,
            onTap: isFree ? () => calendar.onFreeDay(date) : null,
            child: Center(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  '${date.day}',
                  style: context.textStyles.labelMedium?.copyWith(
                    color: past && state == null ? context.tokens.textMuted : foreground,
                    fontWeight: state == null ? FontWeight.w400 : null,
                    decoration: state == DayState.blocked ? TextDecoration.lineThrough : null,
                    decorationColor: foreground,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

(Color, Color) _colors(BuildContext context, DayState? state) => switch (state) {
      null => (context.colors.surface, context.colors.onSurface),
      DayState.reserved => (context.colors.primary, context.colors.onPrimary),
      DayState.requested => (context.tokens.warningSoft, context.tokens.warning),
      DayState.blocked => (context.tokens.neutralSoft, context.tokens.textMuted),
      // Not drawn: the information tone keeps it apart from a block.
      DayState.maintenance => (context.tokens.infoSoft, context.tokens.info),
    };

class _Legend extends StatelessWidget {
  const _Legend({required this.showMaintenance});

  final bool showMaintenance;

  @override
  Widget build(BuildContext context) => Wrap(
        spacing: AppSpacing.s16,
        runSpacing: AppSpacing.s8,
        children: [
          for (final state in DayState.values)
            if (state != DayState.maintenance || showMaintenance) _LegendItem(label: state.legend, state: state),
          const _LegendItem(label: 'Disponible', state: null),
        ],
      );
}

class _LegendItem extends StatelessWidget {
  const _LegendItem({required this.label, required this.state});

  final String label;
  final DayState? state;

  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          CustomPaint(
            foregroundPainter: state == DayState.requested
                ? DashedOutline(
                    color: context.tokens.warning,
                    radius: AppRadii.borderLegende,
                    dash: AppSpacing.s2,
                    gap: AppSpacing.s2,
                    strokeWidth: AppSizes.borderWidth,
                  )
                : null,
            child: Container(
              width: AppSizes.legendMark,
              height: AppSizes.legendMark,
              decoration: BoxDecoration(
                color: _colors(context, state).$1,
                borderRadius: AppRadii.borderLegende,
                border: state == null ? Border.all(color: context.colors.outline) : null,
              ),
            ),
          ),
          AppSpacing.gap6,
          Flexible(child: Text(label, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral))),
        ],
      );
}
