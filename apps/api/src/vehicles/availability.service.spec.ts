import { BadRequestException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, vehicles, vehicleAvailability } from '@carpool/db';
import { AvailabilityService } from './availability.service';
import { randomPhone } from '../../test/helpers/sign-in';

function isoDayOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('AvailabilityService', () => {
  const service = new AvailabilityService();
  let vehicleId: string;
  let hostId: string;

  beforeAll(async () => {
    const [u] = await db.insert(users).values({ phone: randomPhone(), kycStatus: 'approved' }).returning();
    hostId = u.id;
    const [v] = await db.insert(vehicles).values({
      hostUserId: hostId, make: 'Toyota', model: 'RAV4', year: 2018,
      plateNumber: 'AV-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
      mileageKm: 120000, fuelType: 'essence', transmission: 'manual',
      seats: 5, acAvailable: true, dailyPriceFcfa: 25000, pickupAddress: 'Plateau',
    }).returning();
    vehicleId = v.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, hostId));
  });

  afterEach(async () => {
    await db.delete(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
  });

  it('setBlocked replaces the entire set', async () => {
    await service.setBlocked(vehicleId, [isoDayOffset(1), isoDayOffset(2), isoDayOffset(3)]);
    const after1 = await db.select().from(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
    expect(after1).toHaveLength(3);

    await service.setBlocked(vehicleId, [isoDayOffset(5)]);
    const after2 = await db.select().from(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
    expect(after2).toHaveLength(1);
    expect(after2[0].date).toBe(isoDayOffset(5));
  });

  it('setBlocked is idempotent — same set twice produces same rows', async () => {
    const dates = [isoDayOffset(10), isoDayOffset(11)];
    await service.setBlocked(vehicleId, dates);
    await service.setBlocked(vehicleId, dates);
    const rows = await db.select().from(vehicleAvailability).where(eq(vehicleAvailability.vehicleId, vehicleId));
    expect(rows).toHaveLength(2);
  });

  it('setBlocked rejects past dates', async () => {
    await expect(service.setBlocked(vehicleId, [isoDayOffset(-1)])).rejects.toThrow(BadRequestException);
  });

  it('listBlockedRange returns only dates in the window', async () => {
    await service.setBlocked(vehicleId, [isoDayOffset(1), isoDayOffset(50), isoDayOffset(100)]);
    const rows = await service.listBlockedRange(vehicleId, isoDayOffset(0), isoDayOffset(60));
    const dates = rows.map((r) => r.date);
    expect(dates).toContain(isoDayOffset(1));
    expect(dates).toContain(isoDayOffset(50));
    expect(dates).not.toContain(isoDayOffset(100));
  });
});
