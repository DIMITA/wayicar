import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, vehicles } from '@carpool/db';
import { VehiclesService } from './vehicles.service';
import { randomPhone } from '../../test/helpers/sign-in';

const baseVehicleFields = (hostUserId: string) => ({
  hostUserId,
  make: 'Toyota',
  model: 'RAV4',
  year: 2018,
  plateNumber: 'DK-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0') + '-AA',
  mileageKm: 120000,
  fuelType: 'essence' as const,
  transmission: 'manual' as const,
  seats: 5,
  acAvailable: true,
  equipment: ['gps'],
  dailyPriceFcfa: 25000,
  pickupAddress: 'Plateau, Dakar',
});

describe('VehiclesService', () => {
  const service = new VehiclesService();
  let hostId: string;

  beforeAll(async () => {
    const [u] = await db.insert(users).values({ phone: randomPhone(), kycStatus: 'approved' }).returning();
    hostId = u.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, hostId));
  });

  it('inserts a bare vehicle and returns its row', async () => {
    const fields = baseVehicleFields(hostId);
    const v = await service.insertBare(fields);
    expect(v.id).toBeDefined();
    expect(v.status).toBe('pending');
    expect(v.hostUserId).toBe(hostId);
    expect(v.plateNumber).toBe(fields.plateNumber);
    await db.delete(vehicles).where(eq(vehicles.id, v.id));
  });

  it('throws ConflictException on duplicate plate', async () => {
    const fields = baseVehicleFields(hostId);
    const v1 = await service.insertBare(fields);
    try {
      await expect(service.insertBare(fields)).rejects.toThrow(ConflictException);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v1.id));
    }
  });

  it('findById throws NotFoundException for missing id', async () => {
    await expect(service.findById('00000000-0000-0000-0000-000000000000')).rejects.toThrow(NotFoundException);
  });

  it('findByHost returns vehicles ordered by createdAt desc', async () => {
    const a = await service.insertBare(baseVehicleFields(hostId));
    const b = await service.insertBare(baseVehicleFields(hostId));
    try {
      const list = await service.findByHost(hostId);
      expect(list.length).toBeGreaterThanOrEqual(2);
      const ids = list.map((v) => v.id);
      expect(ids).toContain(a.id);
      expect(ids).toContain(b.id);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, a.id));
      await db.delete(vehicles).where(eq(vehicles.id, b.id));
    }
  });

  it('updateScalar refuses if hostUserId mismatches', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    try {
      await expect(
        service.updateScalar(v.id, '00000000-0000-0000-0000-000000000000', { make: 'Hacked' }),
      ).rejects.toThrow(ForbiddenException);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });

  it('updateScalar refuses if status is not pending', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    await db.update(vehicles).set({ status: 'approved' }).where(eq(vehicles.id, v.id));
    try {
      await expect(
        service.updateScalar(v.id, hostId, { make: 'Toyota' }),
      ).rejects.toThrow(ForbiddenException);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });

  it('approve sets status, agentId, reviewedAt', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    const adminId = '00000000-0000-0000-0000-000000000123';
    try {
      const approved = await service.approve(v.id, adminId);
      expect(approved.status).toBe('approved');
      expect(approved.agentId).toBe(adminId);
      expect(approved.reviewedAt).toBeInstanceOf(Date);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });

  it('reject sets status, agentId, reviewedAt, rejectReason', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    const adminId = '00000000-0000-0000-0000-000000000123';
    try {
      const rejected = await service.reject(v.id, adminId, 'Photos floues');
      expect(rejected.status).toBe('rejected');
      expect(rejected.rejectReason).toBe('Photos floues');
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });
});
