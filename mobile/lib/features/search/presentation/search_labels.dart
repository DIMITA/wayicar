import '../../../core/utils/date_formats.dart';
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
