import 'package:intl/intl.dart';

/// « 10h15 »
String formatTime(DateTime time) => DateFormat("HH'h'mm", 'fr').format(time);

/// « 12/03/1994 »
String formatShortDate(DateTime date) => DateFormat('dd/MM/yyyy', 'fr').format(date);

/// « 19 oct. 2026 à 10h15 »
String formatDateTime(DateTime dateTime) =>
    '${DateFormat('d MMM y', 'fr').format(dateTime)} à ${formatTime(dateTime)}';
