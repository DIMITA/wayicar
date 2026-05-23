// packages/db/src/schema/users.ts
import { pgTable, uuid, text, timestamp, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const users = pgTable('users', {
  id:          uuid('id').primaryKey().defaultRandom(),
  phone:       text('phone').notNull().unique(),
  firstName:   text('first_name'),
  lastName:    text('last_name'),
  photoUrl:    text('photo_url'),
  city:        text('city'),
  role:        text('role').notNull().default('guest'),
  kycStatus:   text('kyc_status').notNull().default('pending'),
  locale:      text('locale').notNull().default('fr'),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:   timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  roleCheck: check('users_role_check', sql`${t.role} in ('host','guest','both')`),
  kycCheck: check('users_kyc_status_check', sql`${t.kycStatus} in ('pending','submitted','approved','rejected')`),
}));

export type UserRow = typeof users.$inferSelect;
export type UserInsert = typeof users.$inferInsert;
