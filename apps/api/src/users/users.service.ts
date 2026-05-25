import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, deviceTokens, type UserRow } from '@carpool/db';
import { UpdateUserDto } from './dto/update-user.dto';
import { CloudinaryService } from '../common/cloudinary/cloudinary.service';

export type UserWithProfileComplete = UserRow & { profileComplete: boolean };

function deriveProfileComplete(u: UserRow): boolean {
  return !!(u.firstName && u.lastName && u.photoUrl && u.city && u.role);
}

@Injectable()
export class UsersService {
  constructor(private readonly cloudinary: CloudinaryService) {}

  async findById(id: string): Promise<UserWithProfileComplete> {
    const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!u) throw new NotFoundException();
    return { ...u, profileComplete: deriveProfileComplete(u) };
  }

  async updateProfile(id: string, dto: UpdateUserDto): Promise<UserWithProfileComplete> {
    if (dto.photoUrl && !dto.photoUrl.includes(`carpool/profile-photos/${id}/`)) {
      throw new BadRequestException('photoUrl_outside_user_folder');
    }
    const [u] = await db.update(users).set({ ...dto, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    return { ...u, profileComplete: deriveProfileComplete(u) };
  }

  async registerDeviceToken(userId: string, fcmToken: string, platform: 'android' | 'ios') {
    // Upsert: if fcmToken exists, update userId + lastSeenAt
    await db.insert(deviceTokens)
      .values({ userId, fcmToken, platform })
      .onConflictDoUpdate({
        target: deviceTokens.fcmToken,
        set: { userId, platform, lastSeenAt: new Date() },
      });
    return { ok: true };
  }

  signProfilePhotoUpload(userId: string, publicId: string) {
    const folder = `carpool/profile-photos/${userId}`;
    return this.cloudinary.signUpload({ folder, publicId });
  }
}
