import 'package:intl/intl.dart';

import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../vehicles/domain/vehicle.dart';
import '../../vehicles/domain/vehicle_codes.dart';
import '../domain/search_criteria.dart';
import '../domain/search_period.dart';

/// « Cotonou · 2 nov. 09h00 → 5 nov. 09h00 · 2 filtres »
String describeCriteria(SearchCriteria criteria) {
  final count = criteria.filters.activeCount;
  return [
    criteria.placeLabel,
    if (criteria.hasPeriod) formatSearchPeriod(criteria.startAt!, criteria.endAt!) else 'Dates libres',
    if (count > 0) '$count filtre${count > 1 ? 's' : ''}',
  ].join(' · ');
}

/// « Sam. 24 oct. » (Figma 05), local time.
String formatWeekday(DateTime date) => _capitalised(DateFormat('EEE d MMM', 'fr').format(date.toLocal()));

/// « Sam. 24 – mar. 27 oct. · 3 jours » (Figma 06a), local time. A started
/// day counts, as in the quote.
String formatSearchDays(DateTime startAt, DateTime endAt) {
  final (start, end) = (startAt.toLocal(), endAt.toLocal());
  final sameMonth = start.year == end.year && start.month == end.month;
  final first = DateFormat(sameMonth ? 'EEE d' : 'EEE d MMM', 'fr').format(start);
  final last = DateFormat('EEE d MMM', 'fr').format(end);
  final days = (endAt.difference(startAt).inMinutes / Duration.minutesPerDay).ceil();
  return '${_capitalised(first)} – $last · $days jour${days > 1 ? 's' : ''}';
}

String _capitalised(String text) => '${text[0].toUpperCase()}${text.substring(1)}';

const _renterReasons = {
  'BOOKED': 'Déjà réservé sur ces dates',
  'BLOCKED': 'Indisponible sur ces dates',
  'MAINTENANCE': 'En maintenance sur ces dates',
  'VEHICLE_SUSPENDED': 'Annonce suspendue',
  'VEHICLE_NOT_PUBLISHED': 'Annonce hors ligne',
  'DOCUMENTS_EXPIRED': 'Temporairement indisponible',
  'OWNER_NOT_VERIFIED': 'Temporairement indisponible',
  'RENTAL_DURATION_OUT_OF_RANGE': 'Durée hors des limites du propriétaire',
};

/// The owner wording of MFC-03 (« Vous avez bloqué… ») does not fit a renter.
String renterUnavailableReason(String code) => _renterReasons[code] ?? humanizeCode(code);

String offlineCopyLabel(DateTime savedAt) =>
    'Hors ligne : résultats de votre dernière recherche, du ${formatDateTime(savedAt.toLocal())}.';

/// « Jusqu’à 15 km. 2 000 FCFA, puis 300 FCFA par km. »
String deliveryOfferLabel(DeliveryOffer offer) {
  final fee = switch ((offer.baseFee, offer.feePerKm)) {
    (0, 0) => 'Offerte',
    (final base, 0) => formatFcfa(base),
    (0, final perKm) => '${formatFcfa(perKm)} par km',
    (final base, final perKm) => '${formatFcfa(base)}, puis ${formatFcfa(perKm)} par km',
  };
  return 'Jusqu’à ${offer.radiusKm} km. $fee.';
}
