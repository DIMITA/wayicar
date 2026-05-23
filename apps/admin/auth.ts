import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { db, adminUsers } from '@carpool/db';
import { authConfig } from './auth.config';

const nextAuth = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const email = String(credentials?.email ?? '');
        const password = String(credentials?.password ?? '');
        if (!email || !password) return null;

        const [adminUser] = await db.select().from(adminUsers)
          .where(eq(adminUsers.email, email)).limit(1);
        if (!adminUser) return null;

        const ok = await bcrypt.compare(password, adminUser.passwordHash);
        if (!ok) return null;

        return { id: adminUser.id, email: adminUser.email, name: adminUser.fullName, role: adminUser.role };
      },
    }),
  ],
});

export const { handlers, auth, signIn, signOut } = nextAuth;
export const { GET, POST } = nextAuth.handlers;
