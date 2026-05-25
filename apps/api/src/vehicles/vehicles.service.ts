import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, gte, ilike, inArray, lte, notInArray, sql } from 'drizzle-orm';
import { db, vehicles, vehiclePhotos, vehicleAuditLog, vehicleAvailability, users, type VehicleInsert, type VehicleRow, type VehiclePhotoRow } from '@carpool/db';
import { SearchVehiclesDto } from './dto/search-vehicles.dto';

const REQUIRED_SLOTS = ['front', 'rear', 'left', 'right', 'interior_front', 'odometer'] as const;

@Injectable()
export class VehiclesService {
  async insertBare(fields: VehicleInsert): Promise<VehicleRow> {
    try {
      const [row] = await db.insert(vehicles).values(fields).returning();
      return row;
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('plate_already_used');
      throw e;
    }
  }

  async createWithPhotos(
    hostUserId: string,
    fields: VehicleInsert,
    photos: { slot: string; url: string; orderIdx: number }[],
  ): Promise<VehicleRow> {
    if (photos.length !== 6) {
      throw new BadRequestException('exactly_6_photos_required');
    }
    const slotsSeen = new Set<string>();
    for (const p of photos) {
      if (!REQUIRED_SLOTS.includes(p.slot as any)) {
        throw new BadRequestException(`unknown_slot:${p.slot}`);
      }
      if (slotsSeen.has(p.slot)) {
        throw new BadRequestException(`duplicate_slot:${p.slot}`);
      }
      slotsSeen.add(p.slot);

      if (!p.url.includes(`/vehicle-photos/${hostUserId}/`)) {
        throw new BadRequestException('photo_url_outside_user_folder');
      }
    }
    for (const slot of REQUIRED_SLOTS) {
      if (!slotsSeen.has(slot)) {
        throw new BadRequestException(`missing_slot:${slot}`);
      }
    }

    try {
      return await db.transaction(async (tx) => {
        const [v] = await tx.insert(vehicles).values({ ...fields, hostUserId }).returning();
        await tx.insert(vehiclePhotos).values(
          photos.map((p) => ({ vehicleId: v.id, slot: p.slot, url: p.url, orderIdx: p.orderIdx })),
        );
        return v;
      });
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('plate_already_used');
      throw e;
    }
  }

  async findById(id: string): Promise<VehicleRow> {
    const [v] = await db.select().from(vehicles).where(eq(vehicles.id, id)).limit(1);
    if (!v) throw new NotFoundException('vehicle_not_found');
    return v;
  }

  async findByHost(hostUserId: string): Promise<(VehicleRow & { photos: VehiclePhotoRow[] })[]> {
    const rows = await db.select().from(vehicles)
      .where(eq(vehicles.hostUserId, hostUserId))
      .orderBy(desc(vehicles.createdAt));
    if (rows.length === 0) return [];
    const ids = rows.map((v) => v.id);
    const photos = await db.select().from(vehiclePhotos).where(inArray(vehiclePhotos.vehicleId, ids));
    const byVehicle = new Map<string, VehiclePhotoRow[]>();
    for (const p of photos) {
      const arr = byVehicle.get(p.vehicleId) ?? [];
      arr.push(p);
      byVehicle.set(p.vehicleId, arr);
    }
    return rows.map((v) => ({ ...v, photos: byVehicle.get(v.id) ?? [] }));
  }

  async updateScalar(id: string, hostUserId: string, patch: Partial<VehicleInsert>): Promise<VehicleRow> {
    const v = await this.findById(id);
    if (v.hostUserId !== hostUserId) throw new ForbiddenException('not_owner');
    if (v.status !== 'pending') throw new ForbiddenException('not_editable');

    try {
      const [updated] = await db.update(vehicles)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(vehicles.id, id))
        .returning();
      return updated;
    } catch (e: any) {
      if (e?.code === '23505') throw new ConflictException('plate_already_used');
      throw e;
    }
  }

  async approve(id: string, adminId: string): Promise<VehicleRow> {
    const v = await this.findById(id);
    if (v.status !== 'pending') throw new ForbiddenException('not_reviewable');

    return db.transaction(async (tx) => {
      const [updated] = await tx.update(vehicles)
        .set({ status: 'approved', agentId: adminId, reviewedAt: new Date(), updatedAt: new Date() })
        .where(eq(vehicles.id, id))
        .returning();
      await tx.insert(vehicleAuditLog).values({ vehicleId: id, adminId, action: 'approved' });
      return updated;
    });
  }

  async reject(id: string, adminId: string, reason: string): Promise<VehicleRow> {
    const v = await this.findById(id);
    if (v.status !== 'pending') throw new ForbiddenException('not_reviewable');

    return db.transaction(async (tx) => {
      const [updated] = await tx.update(vehicles)
        .set({ status: 'rejected', agentId: adminId, reviewedAt: new Date(), rejectReason: reason, updatedAt: new Date() })
        .where(eq(vehicles.id, id))
        .returning();
      await tx.insert(vehicleAuditLog).values({ vehicleId: id, adminId, action: 'rejected', reason });
      return updated;
    });
  }

  async logViewed(id: string, adminId: string): Promise<void> {
    await db.insert(vehicleAuditLog).values({ vehicleId: id, adminId, action: 'viewed' });
  }

  async assertOwner(vehicleId: string, hostUserId: string): Promise<void> {
    const v = await this.findById(vehicleId);
    if (v.hostUserId !== hostUserId) throw new ForbiddenException('not_owner');
  }

  async publicGetById(id: string): Promise<object> {
    let vehicle: typeof vehicles.$inferSelect | undefined;
    try {
      const [row] = await db
        .select()
        .from(vehicles)
        .where(and(eq(vehicles.id, id), eq(vehicles.status, 'approved')))
        .limit(1);
      vehicle = row;
    } catch (e: any) {
      // PostgreSQL error 22P02 = invalid_text_representation (e.g. non-uuid string)
      if (e?.code === '22P02') throw new NotFoundException('vehicle_not_found');
      throw e;
    }

    if (!vehicle) throw new NotFoundException('vehicle_not_found');

    const photos = await db
      .select()
      .from(vehiclePhotos)
      .where(eq(vehiclePhotos.vehicleId, id))
      .orderBy(asc(vehiclePhotos.orderIdx));

    const [host] = await db
      .select({
        id: users.id,
        firstName: users.firstName,
        photoUrl: users.photoUrl,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, vehicle.hostUserId))
      .limit(1);

    return {
      id: vehicle.id,
      make: vehicle.make,
      model: vehicle.model,
      year: vehicle.year,
      mileageKm: vehicle.mileageKm,
      fuelType: vehicle.fuelType,
      transmission: vehicle.transmission,
      seats: vehicle.seats,
      acAvailable: vehicle.acAvailable,
      equipment: vehicle.equipment as string[],
      kmIncludedPerDay: vehicle.kmIncludedPerDay,
      extraKmPriceFcfa: vehicle.extraKmPriceFcfa,
      smokingForbidden: vehicle.smokingForbidden,
      petsForbidden: vehicle.petsForbidden,
      dailyPriceFcfa: vehicle.dailyPriceFcfa,
      withDriverAvailable: vehicle.withDriverAvailable,
      driverDailyPriceFcfa: vehicle.driverDailyPriceFcfa ?? null,
      pickupAddress: vehicle.pickupAddress,
      pickupLat: vehicle.pickupLat ?? null,
      pickupLng: vehicle.pickupLng ?? null,
      deliveryRadiusKm: vehicle.deliveryRadiusKm,
      photos: photos.map((p) => ({
        slot: p.slot,
        url: p.url,
        orderIdx: p.orderIdx,
      })),
      host: host
        ? {
            id: host.id,
            firstName: host.firstName,
            photoUrl: host.photoUrl,
            memberSinceYear: host.createdAt.getFullYear(),
          }
        : { id: vehicle.hostUserId, firstName: null, photoUrl: null, memberSinceYear: null },
    };
  }

  async publicSearch(filters: SearchVehiclesDto): Promise<{
    items: object[];
    page: number;
    pageSize: number;
    total: number;
  }> {
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 20;
    const sort = filters.sort ?? 'relevance';

    // Build the WHERE conditions
    const conditions = [eq(vehicles.status, 'approved')];

    if (filters.city) {
      conditions.push(ilike(vehicles.pickupAddress, `%${filters.city}%`));
    }
    if (filters.transmission) {
      conditions.push(eq(vehicles.transmission, filters.transmission));
    }
    if (filters.withDriver === 'true') {
      conditions.push(eq(vehicles.withDriverAvailable, true));
    }
    if (filters.minSeats !== undefined) {
      conditions.push(gte(vehicles.seats, filters.minSeats));
    }
    if (filters.priceMaxFcfa !== undefined) {
      conditions.push(lte(vehicles.dailyPriceFcfa, filters.priceMaxFcfa));
    }
    if (filters.fromDate && filters.toDate) {
      const blockedSubquery = db
        .selectDistinct({ vehicleId: vehicleAvailability.vehicleId })
        .from(vehicleAvailability)
        .where(
          and(
            sql`${vehicleAvailability.date} BETWEEN ${filters.fromDate}::date AND ${filters.toDate}::date`,
            eq(vehicleAvailability.status, 'blocked'),
          ),
        );
      conditions.push(notInArray(vehicles.id, blockedSubquery));
    }

    const where = and(...conditions);

    // Count query
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(where);
    const total = countRow?.count ?? 0;

    // Order by
    let orderBy;
    if (sort === 'price_asc') {
      orderBy = asc(vehicles.dailyPriceFcfa);
    } else if (sort === 'price_desc') {
      orderBy = desc(vehicles.dailyPriceFcfa);
    } else {
      orderBy = desc(vehicles.createdAt);
    }

    // Paginated rows
    const rows = await db
      .select()
      .from(vehicles)
      .where(where)
      .orderBy(orderBy)
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    if (rows.length === 0) {
      return { items: [], page, pageSize, total };
    }

    const ids = rows.map((v) => v.id);
    const hostIds = [...new Set(rows.map((v) => v.hostUserId))];

    // Photo join
    const photos = await db
      .select()
      .from(vehiclePhotos)
      .where(inArray(vehiclePhotos.vehicleId, ids));

    const photosByVehicle = new Map<string, VehiclePhotoRow[]>();
    for (const p of photos) {
      const arr = photosByVehicle.get(p.vehicleId) ?? [];
      arr.push(p);
      photosByVehicle.set(p.vehicleId, arr);
    }

    // Host join
    const hosts = await db
      .select({ id: users.id, firstName: users.firstName, photoUrl: users.photoUrl })
      .from(users)
      .where(inArray(users.id, hostIds));

    const hostsById = new Map(hosts.map((h) => [h.id, h]));

    const items = rows.map((v) => ({
      id: v.id,
      make: v.make,
      model: v.model,
      year: v.year,
      dailyPriceFcfa: v.dailyPriceFcfa,
      pickupAddress: v.pickupAddress,
      seats: v.seats,
      transmission: v.transmission,
      fuelType: v.fuelType,
      withDriverAvailable: v.withDriverAvailable,
      driverDailyPriceFcfa: v.driverDailyPriceFcfa ?? null,
      photos: (photosByVehicle.get(v.id) ?? []).map((p) => ({
        slot: p.slot,
        url: p.url,
        orderIdx: p.orderIdx,
      })),
      host: hostsById.get(v.hostUserId) ?? { id: v.hostUserId, firstName: null, photoUrl: null },
    }));

    return { items, page, pageSize, total };
  }

  async adminList(status: 'pending' | 'approved' | 'rejected', page = 1, pageSize = 25): Promise<VehicleRow[]> {
    const offset = (page - 1) * pageSize;
    return db.select().from(vehicles)
      .where(eq(vehicles.status, status))
      .orderBy(desc(vehicles.createdAt))
      .limit(pageSize)
      .offset(offset);
  }

  async adminGetDetail(id: string, adminId: string): Promise<VehicleRow & { photos: VehiclePhotoRow[] }> {
    const v = await this.findById(id);
    await this.logViewed(id, adminId);
    const photos = await db.select().from(vehiclePhotos).where(eq(vehiclePhotos.vehicleId, id));
    return { ...v, photos };
  }
}
