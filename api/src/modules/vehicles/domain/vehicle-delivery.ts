import { VehicleRuleError } from './vehicle-rule-error';

/** Livraison proposée par le propriétaire (WF-35) : zone limitée, frais en XOF entiers. */
export interface DeliveryOffer {
  radiusKm: number;
  baseFee: number;
  feePerKm: number;
}

export interface DeliveryFare {
  /** Kilomètres entamés, à vol d'oiseau. */
  distanceKm: number;
  fee: number;
}

interface Point {
  latitude: number;
  longitude: number;
}

/** Ligne de devis des frais de livraison ; réservé, absent du catalogue des options. */
export const DELIVERY_LINE = 'DELIVERY';

const EARTH_RADIUS_KM = 6_371;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

function distanceKm(a: Point, b: Point): number {
  const latitude = radians(b.latitude - a.latitude);
  const longitude = radians(b.longitude - a.longitude);
  const chord =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(longitude / 2) ** 2;
  const distance = 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(chord));
  // Au mètre près : un résidu de calcul ne doit pas facturer un kilomètre de plus.
  return Math.round(distance * 1_000) / 1_000;
}

/** Même calage que la position publique : ni la zone ni les frais ne trahissent l'adresse exacte. */
const snapped = ({ latitude, longitude }: Point, grid: number): Point => ({
  latitude: Math.round(latitude / grid) * grid,
  longitude: Math.round(longitude / grid) * grid,
});

export function deliveryFare(
  offer: DeliveryOffer | null,
  vehicle: Point,
  place: Point,
  gridDegrees: number,
): DeliveryFare {
  if (!offer) throw new VehicleRuleError('DELIVERY_NOT_OFFERED');
  const distance = Math.ceil(distanceKm(snapped(vehicle, gridDegrees), place));
  if (distance > offer.radiusKm) {
    throw new VehicleRuleError('DELIVERY_OUT_OF_ZONE', { radiusKm: offer.radiusKm });
  }
  return { distanceKm: distance, fee: offer.baseFee + distance * offer.feePerKm };
}

export function validateDeliveryOffer(
  offer: DeliveryOffer,
  bounds: { maxRadiusKm: number; maxFee: number },
): void {
  const highestFee = offer.baseFee + offer.radiusKm * offer.feePerKm;
  if (offer.radiusKm > bounds.maxRadiusKm || highestFee > bounds.maxFee) {
    throw new VehicleRuleError('DELIVERY_OFFER_OUT_OF_RANGE', { ...bounds });
  }
}
