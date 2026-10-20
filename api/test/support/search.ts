import { BookedVehicles } from '../../src/modules/search/booked-vehicles.port';
import { RegisteredAccount } from './accounts';
import { TestContext } from './test-app';
import { asUser } from './vehicles';

/** Position du véhicule type (VEHICLE) : Cotonou, sur la grille de la position publique. */
export const COTONOU = { latitude: 6.35, longitude: 2.38 };

export interface ResultCard {
  id: string;
  distanceKm: number | null;
  pricing: { dailyPrice: number; period: { days: number; totalAmount: number } | null };
  badges: string[];
  favorite: boolean | null;
  location: { city: string; approximate: { latitude: number; longitude: number } | null };
  [key: string]: unknown;
}

export interface SearchBody {
  page: number;
  pageSize: number;
  total: number;
  results: ResultCard[];
  alternatives: { reason: string; radiusKm: number; results: ResultCard[] } | null;
}

export function search(
  ctx: TestContext,
  query: Record<string, unknown>,
  account?: RegisteredAccount,
) {
  const request = ctx.http().get('/search/vehicles').query(query);
  return account ? request.set(asUser(account)) : request;
}

export async function searchIds(
  ctx: TestContext,
  query: Record<string, unknown>,
  account?: RegisteredAccount,
): Promise<string[]> {
  const { body } = await search(ctx, query, account).expect(200);
  return (body as SearchBody).results.map((card) => card.id);
}

/** Réservations simulées vues par la recherche, en attendant MFC-05. */
export class FakeBookedVehicles extends BookedVehicles {
  bookings: { vehicleId: string; startAt: Date; endAt: Date }[] = [];

  overlapping(startAt: Date, endAt: Date): Promise<string[]> {
    return Promise.resolve(
      this.bookings
        .filter((booking) => booking.startAt < endAt && booking.endAt > startAt)
        .map((booking) => booking.vehicleId),
    );
  }
}

export const setColumns = (ctx: TestContext, vehicleId: string, columns: Record<string, unknown>) =>
  ctx.dataSource.query(
    `UPDATE vehicles SET ${Object.keys(columns)
      .map((column, index) => `"${column}" = $${index + 2}`)
      .join(', ')} WHERE id = $1`,
    [vehicleId, ...Object.values(columns)],
  );
