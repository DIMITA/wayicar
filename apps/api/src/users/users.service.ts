import { Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users, deviceTokens, type UserRow } from '@carpool/db';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  async findById(id: string): Promise<UserRow> {
    const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!u) throw new NotFoundException();
    return u;
  }

  async updateProfile(id: string, dto: UpdateUserDto): Promise<UserRow> {
    const [u] = await db.update(users).set({ ...dto, updatedAt: new Date() }).where(eq(users.id, id)).returning();
    return u;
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
}
