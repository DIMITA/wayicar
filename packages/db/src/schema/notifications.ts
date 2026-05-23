// packages/db/src/schema/notifications.ts
import { pgTable, uuid, text, timestamp, integer, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const deviceTokens = pgTable('device_tokens', {
  id:         uuid('id').primaryKey().defaultRandom(),
  userId:     uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  fcmToken:   text('fcm_token').notNull().unique(),
  platform:   text('platform').notNull(),
  createdAt:  timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  platformCheck: check('device_platform_check', sql`${t.platform} in ('android','ios')`),
}));
