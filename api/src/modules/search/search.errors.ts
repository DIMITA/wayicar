import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';
import { SearchRuleError } from './domain/search-rule-error';

type Details = Record<string, unknown>;
const UNPROCESSABLE = HttpStatus.UNPROCESSABLE_ENTITY;

const RULE_ERRORS: Record<string, { status: HttpStatus; message: (d: Details) => string }> = {
  SEARCH_LOCATION_REQUIRED: {
    status: UNPROCESSABLE,
    message: () =>
      'Indiquez une ville ou une adresse, ou autorisez la géolocalisation, pour lancer la recherche.',
  },
  SEARCH_COORDINATES_INCOMPLETE: {
    status: UNPROCESSABLE,
    message: () => 'Position incomplète : indiquez la latitude et la longitude.',
  },
  SEARCH_RADIUS_TOO_LARGE: {
    status: UNPROCESSABLE,
    message: (d) => `Le rayon de recherche ne peut pas dépasser ${Number(d.maxRadiusKm)} km.`,
  },
  MAP_AREA_INVALID: {
    status: UNPROCESSABLE,
    message: () => 'La zone de la carte est invalide. Déplacez la carte puis réessayez.',
  },
  MAP_AREA_TOO_LARGE: {
    status: UNPROCESSABLE,
    message: () =>
      'La zone affichée est trop étendue. Zoomez sur la carte pour voir les véhicules.',
  },
  SEARCH_DATES_INCOMPLETE: {
    status: UNPROCESSABLE,
    message: () => 'Indiquez une date de début et une date de fin.',
  },
  PERIOD_INVALID: {
    status: UNPROCESSABLE,
    message: () => 'La date de fin doit être postérieure à la date de début.',
  },
  PERIOD_IN_PAST: {
    status: UNPROCESSABLE,
    message: () => 'La date de début est déjà passée. Choisissez une date à venir.',
  },
  PERIOD_TOO_FAR: {
    status: UNPROCESSABLE,
    message: (d) =>
      `Les réservations s’ouvrent ${Number(d.horizonDays)} jours à l’avance au maximum. Choisissez une date plus proche.`,
  },
  PRICE_RANGE_INVALID: {
    status: UNPROCESSABLE,
    message: () => 'Le prix minimum doit être inférieur ou égal au prix maximum.',
  },
  SEARCH_FILTER_UNAVAILABLE: {
    status: UNPROCESSABLE,
    message: () => 'Un des filtres choisis n’est pas disponible. Réinitialisez les filtres.',
  },
  SEARCH_SORT_REQUIRES_POSITION: {
    status: UNPROCESSABLE,
    message: () =>
      'Le tri par distance nécessite votre position. Autorisez la géolocalisation ou choisissez un autre tri.',
  },
  SEARCH_PAGE_TOO_FAR: {
    status: UNPROCESSABLE,
    message: () => 'Affinez votre recherche avec des filtres pour voir plus de résultats.',
  },
  COMPARE_COUNT_INVALID: {
    status: UNPROCESSABLE,
    message: (d) => `Choisissez de ${Number(d.min)} à ${Number(d.max)} véhicules à comparer.`,
  },
  COMPARE_LIMIT_REACHED: {
    status: UNPROCESSABLE,
    message: (d) =>
      `Vous comparez déjà ${Number(d.max)} véhicules. Retirez-en un pour en ajouter un autre.`,
  },
  FAVORITES_LIMIT_REACHED: {
    status: UNPROCESSABLE,
    message: (d) =>
      `Vous avez atteint le nombre maximum de favoris (${Number(d.max)}). Retirez-en un pour en ajouter un autre.`,
  },
  SAVED_SEARCHES_LIMIT_REACHED: {
    status: UNPROCESSABLE,
    message: (d) =>
      `Vous avez atteint le nombre maximum de recherches sauvegardées (${Number(d.max)}). Supprimez-en une pour continuer.`,
  },
};

export function toDomainError(error: SearchRuleError): DomainError {
  const known = RULE_ERRORS[error.code];
  if (!known) return new DomainError(error.code, error.code, UNPROCESSABLE, error.details);
  return new DomainError(error.code, known.message(error.details), known.status, error.details);
}

/** Exécute une règle du domaine et traduit sa violation en erreur HTTP. */
export function applySearchRule<T>(rule: () => T): T {
  try {
    return rule();
  } catch (error) {
    if (error instanceof SearchRuleError) throw toDomainError(error);
    throw error;
  }
}

export const savedSearchNotFound = () =>
  new DomainError(
    'SAVED_SEARCH_NOT_FOUND',
    'Recherche sauvegardée introuvable.',
    HttpStatus.NOT_FOUND,
  );
