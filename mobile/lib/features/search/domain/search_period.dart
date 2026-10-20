import 'package:intl/intl.dart';

import '../../../core/utils/date_formats.dart';

/// Server defaults (`search.pastStartToleranceMinutes`,
/// `vehicles.calendarHorizonDays`); the API stays the judge.
const searchPastTolerance = Duration(minutes: 15);
const searchHorizonDays = 365;

/// The checks of MFC-04A §7, with the API messages, so an invalid period
/// never leaves the phone.
String? validateSearchPeriod(
  DateTime startAt,
  DateTime endAt,
  DateTime now, {
  Duration pastTolerance = searchPastTolerance,
  int horizonDays = searchHorizonDays,
}) {
  if (!endAt.isAfter(startAt)) return 'La date de fin doit être postérieure à la date de début.';
  if (startAt.isBefore(now.subtract(pastTolerance))) {
    return 'La date de début est déjà passée. Choisissez une date à venir.';
  }
  if (startAt.isAfter(now.add(Duration(days: horizonDays)))) {
    return 'Les réservations s’ouvrent $horizonDays jours à l’avance au maximum.';
  }
  return null;
}

/// [day] at [hour]:[minute], in the phone's zone (the renter's).
DateTime atTimeOfDay(DateTime day, {required int hour, required int minute}) =>
    DateTime(day.year, day.month, day.day, hour, minute);

/// « 2 nov. 09h00 → 5 nov. 18h00 » (local time of the phone).
String formatSearchPeriod(DateTime startAt, DateTime endAt) {
  String part(DateTime value) {
    final local = value.toLocal();
    return '${DateFormat('d MMM', 'fr').format(local)} ${formatTime(local)}';
  }

  return '${part(startAt)} → ${part(endAt)}';
}
