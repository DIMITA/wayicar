import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { db, vehiclePhotos, type VehiclePhotoRow } from '@carpool/db';

type PhotoInput = { slot: string; url: string; orderIdx: number };

@Injectable()
export class PhotosService {
  async addPhoto(vehicleId: string, hostUserId: string, input: PhotoInput): Promise<VehiclePhotoRow> {
    this.assertFolderOwnership(input.url, hostUserId);

    const [row] = await db.insert(vehiclePhotos)
      .values({ vehicleId, slot: input.slot, url: input.url, orderIdx: input.orderIdx })
      .onConflictDoUpdate({
        target: [vehiclePhotos.vehicleId, vehiclePhotos.slot],
        set: { url: input.url, orderIdx: input.orderIdx },
      })
      .returning();
    return row;
  }

  async deletePhoto(vehicleId: string, hostUserId: string, photoId: string): Promise<void> {
    const [row] = await db.select().from(vehiclePhotos)
      .where(and(eq(vehiclePhotos.id, photoId), eq(vehiclePhotos.vehicleId, vehicleId)))
      .limit(1);
    if (!row) throw new NotFoundException('photo_not_found');

    await db.delete(vehiclePhotos).where(eq(vehiclePhotos.id, photoId));
  }

  private assertFolderOwnership(url: string, hostUserId: string): void {
    if (!url.includes(`/vehicle-photos/${hostUserId}/`)) {
      throw new BadRequestException('photo_url_outside_user_folder');
    }
  }
}
