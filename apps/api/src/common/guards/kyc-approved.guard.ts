import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { db, users } from '@carpool/db';

@Injectable()
export class KycApprovedGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (process.env.NODE_ENV !== 'production') return true;

    const req = ctx.switchToHttp().getRequest();
    const userId = req.user?.userId;
    if (!userId) throw new ForbiddenException('not_authenticated');

    const [u] = await db.select({ kycStatus: users.kycStatus }).from(users).where(eq(users.id, userId)).limit(1);
    if (!u) throw new ForbiddenException('user_not_found');
    if (u.kycStatus !== 'approved') throw new ForbiddenException('kyc_not_approved');
    return true;
  }
}
