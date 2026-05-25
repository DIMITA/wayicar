import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { db, vehicles, type VehicleInsert, type VehicleRow } from '@carpool/db';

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

  async findById(id: string): Promise<VehicleRow> {
    const [v] = await db.select().from(vehicles).where(eq(vehicles.id, id)).limit(1);
    if (!v) throw new NotFoundException('vehicle_not_found');
    return v;
  }

  async findByHost(hostUserId: string): Promise<VehicleRow[]> {
    return db.select().from(vehicles).where(eq(vehicles.hostUserId, hostUserId)).orderBy(desc(vehicles.createdAt));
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

    const [updated] = await db.update(vehicles)
      .set({ status: 'approved', agentId: adminId, reviewedAt: new Date(), updatedAt: new Date() })
      .where(eq(vehicles.id, id))
      .returning();
    return updated;
  }

  async reject(id: string, adminId: string, reason: string): Promise<VehicleRow> {
    const v = await this.findById(id);
    if (v.status !== 'pending') throw new ForbiddenException('not_reviewable');

    const [updated] = await db.update(vehicles)
      .set({ status: 'rejected', agentId: adminId, reviewedAt: new Date(), rejectReason: reason, updatedAt: new Date() })
      .where(eq(vehicles.id, id))
      .returning();
    return updated;
  }
}
