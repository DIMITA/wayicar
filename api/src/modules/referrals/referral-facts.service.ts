import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

/** Faits lus chez les autres modules, sans dépendre de leur code. */
@Injectable()
export class ReferralFactsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async hasCompletedBooking(userId: string): Promise<boolean> {
    return (await this.firstCompletedBooking(userId)) !== null;
  }

  /** Une location entre le parrain et son filleul ne compte pas : elle serait facile à simuler. */
  async firstCompletedBooking(userId: string, exceptWith?: string): Promise<string | null> {
    const [row] = await this.db.query<{ id: string }[]>(
      `SELECT id FROM bookings
        WHERE status = 'COMPLETED' AND ("renterId" = $1 OR "ownerId" = $1)
          AND ($2::uuid IS NULL OR ("renterId" <> $2 AND "ownerId" <> $2))
        ORDER BY "endAt" LIMIT 1`,
      [userId, exceptWith ?? null],
    );
    return row?.id ?? null;
  }

  /** Même adresse et même appareil sur les deux comptes. */
  async shareDevice(a: string, b: string): Promise<boolean> {
    const [row] = await this.db.query<{ shared: boolean }[]>(
      `SELECT EXISTS (
         SELECT 1 FROM sessions x JOIN sessions y ON y.ip = x.ip AND y."userAgent" = x."userAgent"
          WHERE x."userId" = $1 AND y."userId" = $2) AS shared`,
      [a, b],
    );
    return row.shared;
  }
}
