import 'package:flutter/material.dart' show DateUtils;
import 'package:intl/intl.dart';

/// « 10h15 »
String formatTime(DateTime time) => DateFormat("HH'h'mm", 'fr').format(time);

/// « 12/03/1994 »
String formatShortDate(DateTime date) => DateFormat('dd/MM/yyyy', 'fr').format(date);

/// « 19 oct. 2026 à 10h15 »
String formatDateTime(DateTime dateTime) =>
    '${DateFormat('d MMM y', 'fr').format(dateTime)} à ${formatTime(dateTime)}';

/// « 3 nov. 2026 »
String formatDay(DateTime date) => DateFormat('d MMM y', 'fr').format(date);

/// « Novembre 2026 »
String formatMonth(int year, int month) {
  final label = DateFormat('MMMM y', 'fr').format(DateTime(year, month));
  return '${label[0].toUpperCase()}${label.substring(1)}';
}

/// « 09:00 » (Figma 08)
String formatClock(DateTime time) => DateFormat('HH:mm', 'fr').format(time);

/// « samedi 24 octobre »
String formatWeekday(DateTime date) => DateFormat('EEEE d MMMM', 'fr').format(date);

/// « Samedi 24 octobre · 09:00 »
String formatWeekdayTime(DateTime date) {
  final day = formatWeekday(date);
  return '${day[0].toUpperCase()}${day.substring(1)} · ${formatClock(date)}';
}

/// « 24 → 27 oct. », « 30 oct. → 2 nov. »
String formatCompactPeriod(DateTime start, DateTime end) {
  final sameMonth = start.year == end.year && start.month == end.month;
  return '${DateFormat(sameMonth ? 'd' : 'd MMM', 'fr').format(start)} → ${DateFormat('d MMM', 'fr').format(end)}';
}

/// « 11:30 » today, « 25 oct. à 11:30 » another day.
String formatUntil(DateTime deadline, DateTime now) =>
    DateUtils.isSameDay(deadline, now) ? formatClock(deadline) : '${DateFormat('d MMM', 'fr').format(deadline)} à ${formatClock(deadline)}';

/// « 24 oct. 09:00 → 27 oct. 18:00 » (Figma 12)
String formatTimedPeriod(DateTime start, DateTime end) {
  final format = DateFormat('d MMM HH:mm', 'fr');
  return '${format.format(start)} → ${format.format(end)}';
}

/// « mardi 27 oct. à 18:00 »
String formatReturn(DateTime end) => '${DateFormat('EEEE d MMM', 'fr').format(end)} à ${formatClock(end)}';

/// « du 14 au 16 oct. », « du 30 oct. au 2 nov. »
String formatPlannedPeriod(DateTime start, DateTime end) {
  final sameMonth = start.year == end.year && start.month == end.month;
  return 'du ${DateFormat(sameMonth ? 'd' : 'd MMM', 'fr').format(start)} au ${DateFormat('d MMM', 'fr').format(end)}';
}

/// « Aujourd’hui », « Hier », « 18 oct. »
String formatRecentDay(DateTime day, DateTime now) {
  if (DateUtils.isSameDay(day, now)) return 'Aujourd’hui';
  if (DateUtils.isSameDay(day, DateUtils.addDaysToDate(now, -1))) return 'Hier';
  return DateFormat('d MMM', 'fr').format(day);
}

/// « 09:16 » today, else the day.
String formatRecent(DateTime time, DateTime now) =>
    DateUtils.isSameDay(time, now) ? formatClock(time) : formatRecentDay(time, now);

/// « du 14 au 16 octobre », « du 30 octobre au 2 novembre »
String formatLongPeriod(DateTime start, DateTime end) {
  final sameMonth = start.year == end.year && start.month == end.month;
  return 'du ${DateFormat(sameMonth ? 'd' : 'd MMMM', 'fr').format(start)} au ${DateFormat('d MMMM', 'fr').format(end)}';
}

/// « 6 novembre »
String formatLongDay(DateTime day) => DateFormat('d MMMM', 'fr').format(day);

/// « 16 oct. »
String formatShortDay(DateTime day) => DateFormat('d MMM', 'fr').format(day);

/// « lundi 20 octobre, 19:00 »
String formatDeadline(DateTime time) => '${formatWeekday(time)}, ${formatClock(time)}';

/// « 1:05 »
String formatDuration(Duration duration) =>
    '${duration.inMinutes}:${'${duration.inSeconds % 60}'.padLeft(2, '0')}';

/// « 13 oct. à 09:16 »
String formatSeen(DateTime time) => '${formatShortDay(time)} à ${formatClock(time)}';
