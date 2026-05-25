import { BadRequestException, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, vehicles, vehiclePhotos } from '@carpool/db';
import { PhotosService } from './photos.service';
import { randomPhone } from '../../test/helpers/sign-in';

describe('PhotosService', () => {
  const service = new PhotosService();
  let hostId: string;
  let vehicleId: string;

  beforeAll(async () => {
    const [u] = await db.insert(users).values({ phone: randomPhone(), kycStatus: 'approved' }).returning();
    hostId = u.id;
    const [v] = await db.insert(vehicles).values({
      hostUserId: hostId, make: 'Toyota', model: 'RAV4', year: 2018,
      plateNumber: 'PT-' + Math.floor(Math.random() * 1e6).toString().padStart(6, '0'),
      mileageKm: 120000, fuelType: 'essence', transmission: 'manual',
      seats: 5, acAvailable: true, dailyPriceFcfa: 25000, pickupAddress: 'Plateau',
    }).returning();
    vehicleId = v.id;
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.id, hostId));
  });

  afterEach(async () => {
    await db.delete(vehiclePhotos).where(eq(vehiclePhotos.vehicleId, vehicleId));
  });

  it('addPhoto persists a row with the right slot+url', async () => {
    const url = `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/front.jpg`;
    const photo = await service.addPhoto(vehicleId, hostId, { slot: 'front', url, orderIdx: 0 });
    expect(photo.slot).toBe('front');
    expect(photo.url).toBe(url);
  });

  it('addPhoto rejects URL outside the host folder', async () => {
    await expect(
      service.addPhoto(vehicleId, hostId, {
        slot: 'front',
        url: 'https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/another-user/front.jpg',
        orderIdx: 0,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('addPhoto replaces an existing slot atomically (unique constraint)', async () => {
    const url1 = `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/front-1.jpg`;
    const url2 = `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/front-2.jpg`;
    await service.addPhoto(vehicleId, hostId, { slot: 'front', url: url1, orderIdx: 0 });
    const replaced = await service.addPhoto(vehicleId, hostId, { slot: 'front', url: url2, orderIdx: 0 });
    expect(replaced.url).toBe(url2);

    const all = await db.select().from(vehiclePhotos).where(eq(vehiclePhotos.vehicleId, vehicleId));
    expect(all.filter((p) => p.slot === 'front')).toHaveLength(1);
  });

  it('deletePhoto removes the row', async () => {
    const url = `https://res.cloudinary.com/demo/image/upload/v1/carpool/vehicle-photos/${hostId}/front.jpg`;
    const photo = await service.addPhoto(vehicleId, hostId, { slot: 'front', url, orderIdx: 0 });
    await service.deletePhoto(vehicleId, hostId, photo.id);
    const remaining = await db.select().from(vehiclePhotos).where(eq(vehiclePhotos.id, photo.id));
    expect(remaining).toHaveLength(0);
  });

  it('deletePhoto throws NotFoundException for missing photoId', async () => {
    await expect(
      service.deletePhoto(vehicleId, hostId, '00000000-0000-0000-0000-000000000000'),
    ).rejects.toThrow(NotFoundException);
  });
});
