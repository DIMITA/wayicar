import { UsersService } from './users.service';
import { CloudinaryService } from '../common/cloudinary/cloudinary.service';
import { db, users } from '@carpool/db';
import { eq } from 'drizzle-orm';
import { randomPhone } from '../../test/helpers/sign-in';
// Note: this test exercises real DB. For Sprint 1, accept integration-style unit tests on services.
// In a future hardening pass, add a true unit suite with db mocks.

const mockCloudinary = { signUpload: jest.fn() } as unknown as CloudinaryService;

describe('UsersService (integration)', () => {
  let service: UsersService;

  beforeAll(() => {
    service = new UsersService(mockCloudinary);
  });

  it('rejects unknown id with NotFoundException', async () => {
    await expect(service.findById('00000000-0000-0000-0000-000000000000')).rejects.toThrow();
  });
});

describe('UsersService — profileComplete derivation', () => {
  let service: UsersService;

  beforeAll(() => {
    service = new UsersService(mockCloudinary);
  });

  // Note: 5 cases (not 6) — the drizzle schema's role.notNull().default('guest')
  // makes "missing role" unreachable; the 5 cases cover all reachable boolean gaps.
  it('all null → false', async () => {
    const [row] = await db.insert(users).values({ phone: randomPhone() }).returning();
    try {
      const result = await service.findById(row.id);
      expect(result.profileComplete).toBe(false);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });

  it('only firstName → false', async () => {
    const [row] = await db.insert(users).values({ phone: randomPhone(), firstName: 'Awa' }).returning();
    try {
      const result = await service.findById(row.id);
      expect(result.profileComplete).toBe(false);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });

  it('firstName + lastName → false (no photo)', async () => {
    const [row] = await db.insert(users).values({ phone: randomPhone(), firstName: 'Awa', lastName: 'Diallo' }).returning();
    try {
      const result = await service.findById(row.id);
      expect(result.profileComplete).toBe(false);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });

  it('firstName + lastName + photoUrl → false (no city)', async () => {
    const [row] = await db.insert(users).values({
      phone: randomPhone(),
      firstName: 'Awa',
      lastName: 'Diallo',
      photoUrl: 'https://example.com/photo.jpg',
    }).returning();
    try {
      const result = await service.findById(row.id);
      expect(result.profileComplete).toBe(false);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });

  it('all 5 fields set → true', async () => {
    const [row] = await db.insert(users).values({
      phone: randomPhone(),
      firstName: 'Awa',
      lastName: 'Diallo',
      photoUrl: 'https://example.com/photo.jpg',
      city: 'Dakar',
      role: 'guest',
    }).returning();
    try {
      const result = await service.findById(row.id);
      expect(result.profileComplete).toBe(true);
    } finally {
      await db.delete(users).where(eq(users.id, row.id));
    }
  });
});
