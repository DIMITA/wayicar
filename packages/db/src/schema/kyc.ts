// packages/db/src/schema/kyc.ts
import { pgTable, uuid, text, timestamp, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const kycSubmissions = pgTable('kyc_submissions', {
  id:           uuid('id').primaryKey().defaultRandom(),
  userId:       uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  docType:      text('doc_type').notNull(),
  docFrontUrl:  text('doc_front_url').notNull(),
  docBackUrl:   text('doc_back_url'),
  selfieUrl:    text('selfie_url').notNull(),
  status:       text('status').notNull().default('pending'),
  rejectReason: text('reject_reason'),
  agentId:      uuid('agent_id'),
  reviewedAt:   timestamp('reviewed_at', { withTimezone: true }),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  docTypeCheck: check('kyc_doc_type_check', sql`${t.docType} in ('permis','cni','passport')`),
  statusCheck: check('kyc_status_check', sql`${t.status} in ('pending','approved','rejected')`),
}));
