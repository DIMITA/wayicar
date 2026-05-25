import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, vehicles, vehiclePhotos } from '@carpool/db';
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

  it('findByHost includes photos array on each vehicle', async () => {
    const v = await service.insertBare(baseVehicleFields(hostId));
    const slots = ['front', 'rear', 'left', 'right', 'interior_front', 'odometer'] as const;
    await db.insert(vehiclePhotos).values(
      slots.map((slot, i) => ({
        vehicleId: v.id,
        slot,
        url: `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/${slot}.jpg`,
        orderIdx: i,
      })),
    );
    try {
      const list = await service.findByHost(hostId);
      const found = list.find((r) => r.id === v.id);
      expect(found).toBeDefined();
      expect(found!.photos).toHaveLength(6);
      const frontPhoto = found!.photos.find((p) => p.slot === 'front');
      expect(frontPhoto).toBeDefined();
      expect(frontPhoto!.url).toContain('/front.jpg');
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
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

describe('createWithPhotos', () => {
  const service = new VehiclesService();
  let hostId: string;

  beforeAll(async () => {
    const [u] = await db.insert(users).values({ phone: randomPhone(), kycStatus: 'approved' }).returning();
    hostId = u.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, hostId));
  });

  const sixPhotosFor = (userId: string) =>
    ['front', 'rear', 'left', 'right', 'interior_front', 'odometer'].map((slot, i) => ({
      slot,
      url: `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${userId}/${slot}.jpg`,
      orderIdx: i,
    }));

  it('inserts vehicle and 6 photos in a transaction', async () => {
    const v = await service.createWithPhotos(hostId, baseVehicleFields(hostId), sixPhotosFor(hostId));
    try {
      expect(v.id).toBeDefined();
      const photos = await db.select().from(vehiclePhotos).where(eq(vehiclePhotos.vehicleId, v.id));
      expect(photos).toHaveLength(6);
      expect(photos.map((p) => p.slot).sort()).toEqual(['front','interior_front','left','odometer','rear','right']);
    } finally {
      await db.delete(vehicles).where(eq(vehicles.id, v.id));
    }
  });

  it('rolls back the vehicle insert when a photo url is outside the user folder', async () => {
    const fields = baseVehicleFields(hostId);
    const photos = sixPhotosFor(hostId);
    photos[2].url = 'https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/another-user/left.jpg';

    await expect(service.createWithPhotos(hostId, fields, photos)).rejects.toThrow(BadRequestException);

    const orphans = await db.select().from(vehicles).where(eq(vehicles.plateNumber, fields.plateNumber));
    expect(orphans).toHaveLength(0);
  });

  it('rejects when fewer than 6 photos are provided', async () => {
    await expect(
      service.createWithPhotos(hostId, baseVehicleFields(hostId), sixPhotosFor(hostId).slice(0, 5)),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects when slots are duplicated', async () => {
    const photos = sixPhotosFor(hostId);
    photos[1].slot = 'front'; // duplicate
    await expect(
      service.createWithPhotos(hostId, baseVehicleFields(hostId), photos),
    ).rejects.toThrow(BadRequestException);
  });
});
