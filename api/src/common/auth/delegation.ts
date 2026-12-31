import { SetMetadata } from '@nestjs/common';

/** Droits confiés à un gestionnaire (WF-36). Argent, identité et contrats restent au propriétaire. */
export enum FleetPermission {
  Vehicles = 'VEHICLES',
  Calendar = 'CALENDAR',
  Pricing = 'PRICING',
  Bookings = 'BOOKINGS',
  Reports = 'REPORTS',
}

/** Le gestionnaire envoie l'identifiant du propriétaire pour lequel il agit. */
export const ACTING_FOR_HEADER = 'x-acting-for';

export const DELEGABLE = 'delegable';

/** Route ouverte à un gestionnaire qui a ce droit. `null` : réservée au propriétaire lui-même. */
export const Delegable = (permission: FleetPermission | null) => SetMetadata(DELEGABLE, permission);
