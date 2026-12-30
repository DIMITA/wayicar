import 'package:flutter/foundation.dart';
import 'package:intl/intl.dart';

import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../bookings/domain/booking.dart';
import '../../bookings/domain/booking_codes.dart';
import '../../bookings/domain/booking_rules.dart';
import '../../vehicles/domain/vehicle.dart';
import '../../vehicles/domain/vehicle_codes.dart';

const dashboardMonths = 6;

@immutable
class MonthRevenue {
  const MonthRevenue(this.month, this.amount);

  /// First day of the month.
  final DateTime month;
  final int amount;
}

/// First month of the chart shown at [now].
DateTime firstDashboardMonth(DateTime now) => DateTime(now.year, now.month - dashboardMonths + 1);

/// What the owner earned, commission deducted, by month of the end of the
/// rental (in the zone of the vehicle). The current month comes last.
List<MonthRevenue> monthlyRevenue(List<BookingSummary> bookings, DateTime now) {
  final amounts = <DateTime, int>{};
  for (final booking in bookings) {
    if (booking.status != BookingStatus.completed) continue;
    final end = bookingWallClock(booking.endAt, booking.vehicle.timezone);
    amounts.update(
      DateTime(end.year, end.month),
      (sum) => sum + (booking.ownerPayoutAmount ?? 0),
      ifAbsent: () => booking.ownerPayoutAmount ?? 0,
    );
  }
  final first = firstDashboardMonth(now);
  return [
    for (var index = 0; index < dashboardMonths; index++)
      if (DateTime(first.year, first.month + index) case final month) MonthRevenue(month, amounts[month] ?? 0),
  ];
}

/// Change in percent; null without a month to compare with.
int? revenueTrend(int current, int previous) =>
    previous <= 0 ? null : ((current - previous) * 100 / previous).round();

String monthName(DateTime month) => DateFormat('MMMM', 'fr').format(month);

/// « Revenus d’octobre », « Revenus de septembre »
String revenueTitle(DateTime month) {
  final name = monthName(month);
  return RegExp('^[aeiouyéèêàâîïôöûü]').hasMatch(name) ? 'Revenus d’$name' : 'Revenus de $name';
}

/// Requests the owner can still answer, the most urgent first.
List<BookingSummary> pendingRequests(List<BookingSummary> bookings, DateTime now) => bookings
    .where((booking) =>
        booking.status == BookingStatus.pendingOwner && (booking.deadlineAt?.isAfter(now) ?? true))
    .toList()
  ..sort((a, b) => (a.deadlineAt ?? a.startAt).compareTo(b.deadlineAt ?? b.startAt));

typedef VehicleSituation = ({String label, String detail, StatusTone tone});

/// « Louée · Retour prévu le 27 oct. à 18:00 », « Disponible · 15 000 FCFA / jour ».
VehicleSituation vehicleSituation(VehicleSummary vehicle, List<BookingSummary> bookings) {
  for (final booking in bookings) {
    if (booking.status != BookingStatus.inProgress || booking.vehicle.id != vehicle.id) continue;
    final end = bookingWallClock(booking.endAt, booking.vehicle.timezone);
    return (
      label: 'Louée',
      detail: 'Retour prévu le ${formatShortDay(end)} à ${formatClock(end)}',
      tone: StatusTone.info,
    );
  }
  final price = vehicle.dailyPrice;
  final detail = price == null ? 'Prix à définir' : '${formatFcfa(price)} / jour';
  if (vehicle.status != VehicleStatus.published) {
    return (label: vehicle.status.label, detail: detail, tone: vehicle.status.tone);
  }
  return (label: 'Disponible', detail: detail, tone: StatusTone.success);
}
