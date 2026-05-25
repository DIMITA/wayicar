import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { KycApprovedGuard } from './kyc-approved.guard';
import { db, users } from '@carpool/db';
import { eq } from 'drizzle-orm';

function mockCtx(userId: string | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user: userId ? { userId } : undefined }) }),
  } as unknown as ExecutionContext;
}

describe('KycApprovedGuard', () => {
  const guard = new KycApprovedGuard();
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => { process.env.NODE_ENV = originalEnv; });

  it('bypasses the check when NODE_ENV is development', async () => {
    process.env.NODE_ENV = 'development';
    await expect(guard.canActivate(mockCtx('any-id'))).resolves.toBe(true);
  });

  it('bypasses the check when NODE_ENV is test', async () => {
    process.env.NODE_ENV = 'test';
    await expect(guard.canActivate(mockCtx('any-id'))).resolves.toBe(true);
  });

  it('does NOT bypass when NODE_ENV is unset', async () => {
    delete process.env.NODE_ENV;
    // No userId in request → expect ForbiddenException, NOT silent bypass.
    await expect(guard.canActivate(mockCtx(undefined))).rejects.toThrow(ForbiddenException);
  });

  it('does NOT bypass when NODE_ENV is staging', async () => {
    process.env.NODE_ENV = 'staging';
    await expect(guard.canActivate(mockCtx(undefined))).rejects.toThrow(ForbiddenException);
  });

  it('allows the request when kycStatus is approved (production)', async () => {
    process.env.NODE_ENV = 'production';
    const phone = '+221' + Math.floor(Math.random() * 1e9).toString().padStart(9, '0');
    const [row] = await db.insert(users).values({ phone, kycStatus: 'approved' }).returning();
    try {
      await expect(guard.canActivate(mockCtx(row.id))).resolves.toBe(true);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });

  it('rejects when kycStatus is not approved (production)', async () => {
    process.env.NODE_ENV = 'production';
    const phone = '+221' + Math.floor(Math.random() * 1e9).toString().padStart(9, '0');
    const [row] = await db.insert(users).values({ phone, kycStatus: 'pending' }).returning();
    try {
      await expect(guard.canActivate(mockCtx(row.id))).rejects.toThrow(ForbiddenException);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });

  it('rejects when no userId is present in request (production)', async () => {
    process.env.NODE_ENV = 'production';
    await expect(guard.canActivate(mockCtx(undefined))).rejects.toThrow(ForbiddenException);
  });
});
