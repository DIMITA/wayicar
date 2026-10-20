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
