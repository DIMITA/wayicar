import { pgTable, uuid, text, timestamp, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const waitlist = pgTable(
  'waitlist',
  {
    id:          uuid('id').primaryKey().defaultRandom(),
    phone:       text('phone').notNull().unique(),
    role:        text('role').notNull(),
    city:        text('city').notNull(),
    locale:      text('locale').notNull().default('fr'),
    utmSource:   text('utm_source'),
    utmCampaign: text('utm_campaign'),
    utmMedium:   text('utm_medium'),
    createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    createdAtIdx: index('waitlist_created_at_idx').on(t.createdAt.desc()),
    roleCheck:    check('waitlist_role_check', sql`${t.role} in ('host','guest','both')`),
  })
);

export const notifLog = pgTable('notif_log', {
  id:             uuid('id').primaryKey().defaultRandom(),
  waitlistId:     uuid('waitlist_id').references(() => waitlist.id, { onDelete: 'cascade' }),
  channel:        text('channel').notNull(),
  status:         text('status').notNull(),
  providerMsgid:  text('provider_msgid'),
  error:          text('error'),
  createdAt:      timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type WaitlistRow = typeof waitlist.$inferSelect;
export type WaitlistInsert = typeof waitlist.$inferInsert;
export type NotifLogInsert = typeof notifLog.$inferInsert;
