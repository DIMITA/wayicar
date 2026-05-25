import { BadRequestException, Injectable } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { db, vehicleAvailability, type VehicleAvailabilityRow } from '@carpool/db';

@Injectable()
export class AvailabilityService {
  async setBlocked(vehicleId: string, dates: string[]): Promise<void> {
    const todayIso = new Date().toISOString().slice(0, 10);
    for (const d of dates) {
      if (d < todayIso) throw new BadRequestException('past_date_not_allowed');
    }

    await db.transaction(async (tx) => {
      await tx.delete(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
      if (dates.length === 0) return;
      await tx.insert(vehicleAvailability).values(
        dates.map((d) => ({ vehicleId, date: d, status: 'blocked' as const })),
      );
    });
  }

  async listBlockedRange(vehicleId: string, from: string, to: string): Promise<VehicleAvailabilityRow[]> {
    return db.select().from(vehicleAvailability).where(
      and(
        eq(vehicleAvailability.vehicleId, vehicleId),
        gte(vehicleAvailability.date, from),
        lte(vehicleAvailability.date, to),
      ),
    );
  }
}
