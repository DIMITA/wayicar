import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../domain/owner_dashboard.dart';

/// « Revenus » (Figma 15): the month, its change and the last six months.
class RevenueCard extends StatelessWidget {
  const RevenueCard({super.key, required this.months, required this.isComplete});

  final List<MonthRevenue> months;

  /// False: the history was too long to be added up on the phone.
  final bool isComplete;

  @override
  Widget build(BuildContext context) {
    final current = months.last;
    final previous = months[months.length - 2];
    final trend = revenueTrend(current.amount, previous.amount);
    final onDark = context.colors.onInverseSurface;
    return Material(
      color: context.colors.inverseSurface,
      borderRadius: AppRadii.borderL,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(AppRoutes.earnings),
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.s20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                revenueTitle(current.month),
                style: context.textStyles.bodySmall?.copyWith(color: context.colors.outline),
              ),
              AppSpacing.gap4,
              Text(
                isComplete ? formatFcfa(current.amount) : 'Voir mes versements',
                style: context.textStyles.displayLarge?.copyWith(color: onDark),
              ),
              if (isComplete) ...[
                AppSpacing.gap4,
                _Trend(trend: trend, previous: previous.month),
                AppSpacing.gap4,
                _Chart(months: months),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _Trend extends StatelessWidget {
  const _Trend({required this.trend, required this.previous});

  final int? trend;
  final DateTime previous;

  @override
  Widget build(BuildContext context) {
    final trend = this.trend;
    final style = context.textStyles.labelSmall?.copyWith(color: context.tokens.brandSoft);
    if (trend == null) return Text('Pas de revenus en ${monthName(previous)}', style: style);
    return Row(
      children: [
        // Only a rise is drawn.
        if (trend > 0) ...[
          AppIcon(AppIcons.tendance, size: AppSizes.iconS, color: context.tokens.online),
          AppSpacing.gap6,
        ],
        Expanded(
          child: Text(
            '${trend > 0 ? '+' : trend < 0 ? '−' : ''}${trend.abs()}\u00a0% par rapport à ${monthName(previous)}',
            style: style,
          ),
        ),
      ],
    );
  }
}

class _Chart extends StatelessWidget {
  const _Chart({required this.months});

  final List<MonthRevenue> months;

  @override
  Widget build(BuildContext context) {
    final highest = months.map((month) => month.amount).reduce(math.max);
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.s16),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        spacing: AppSpacing.s12,
        children: [
          for (final month in months)
            Expanded(child: _Bar(month: month, share: highest <= 0 ? 0 : month.amount / highest, isCurrent: month == months.last)),
        ],
      ),
    );
  }
}

class _Bar extends StatelessWidget {
  const _Bar({required this.month, required this.share, required this.isCurrent});

  final MonthRevenue month;
  final double share;
  final bool isCurrent;

  @override
  Widget build(BuildContext context) => Semantics(
        label: '${monthName(month.month)} : ${formatFcfa(month.amount)}',
        excludeSemantics: true,
        child: Column(
          children: [
            Container(
              // A month without revenue keeps a line on the axis.
              height: math.max(share * AppSizes.revenueBarHeight, AppSizes.focusBorderWidth),
              decoration: BoxDecoration(
                color: isCurrent ? context.tokens.online : AppColors.blanc16,
                borderRadius: AppRadii.borderBarre,
              ),
            ),
            AppSpacing.gap6,
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                DateFormat('MMM', 'fr').format(month.month),
                style: context.textStyles.labelSmall?.copyWith(
                  color: isCurrent ? context.colors.onInverseSurface : context.colors.outline,
                ),
              ),
            ),
          ],
        ),
      );
}
