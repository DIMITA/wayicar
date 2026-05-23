import bcrypt from 'bcrypt';
import { db, adminUsers } from '@carpool/db';
import { eq } from 'drizzle-orm';

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  const fullName = process.env.SEED_ADMIN_NAME ?? 'carPool admin';
  if (!email || !password) {
    console.error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD env vars required');
    process.exit(1);
  }

  const [existing] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  if (existing) {
    console.log(`Admin ${email} already exists (id=${existing.id})`);
    process.exit(0);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const [created] = await db.insert(adminUsers).values({ email, passwordHash, fullName, role: 'superadmin' }).returning();
  console.log(`Created admin ${created.email} (id=${created.id})`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
