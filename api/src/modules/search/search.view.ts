import { PeriodPrice } from './domain/search-pricing';
import { ListingBadge, roundDistanceKm } from './domain/search-ranking';
import { SearchRow } from './vehicle-search.query';

export interface ResultExtras {
  periodPrice: PeriodPrice | null;
  badges: ListingBadge[];
  /** null : utilisateur anonyme. */
  favorite: boolean | null;
}

/**
 * Carte d'un résultat (MFC-04C §4), cohérente avec la fiche publique de MFC-03G. Position publique
 * approximative uniquement : jamais d'adresse ni de coordonnées exactes.
 */
export function toResultView(row: SearchRow, extras: ResultExtras) {
  return {
    id: row.id,
    brand: row.brand,
    model: row.model,
    year: row.year,
    category: row.category,
    transmission: row.transmission,
    energy: row.energy,
    seats: row.seats,
    equipment: row.equipment,
    mainPhotoUrl: row.mainPhotoUrl,
    location: {
      countryCode: row.countryCode,
      city: row.city,
      locationLabel: row.locationLabel,
      approximate:
        row.approxLatitude === null || row.approxLongitude === null
          ? null
          : { latitude: row.approxLatitude, longitude: row.approxLongitude },
    },
    distanceKm: roundDistanceKm(row.distanceMeters),
    pricing: {
      currency: 'XOF' as const,
      dailyPrice: row.dailyPrice,
      period: extras.periodPrice,
    },
    includedKmPerDay: row.includedKmPerDay,
    instantBooking: row.instantBooking,
    delivery: row.delivery,
    rating: { average: row.ratingAverage, count: row.ratingCount },
    badges: extras.badges,
    favorite: extras.favorite,
    publishedAt: row.publishedAt,
  };
}

export type ResultView = ReturnType<typeof toResultView>;
