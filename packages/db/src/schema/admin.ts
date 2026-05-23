// packages/db/src/schema/admin.ts
import { pgTable, uuid, text, timestamp, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { kycSubmissions } from './kyc';

export const adminUsers = pgTable('admin_users', {
  id:           uuid('id').primaryKey().defaultRandom(),
  email:        text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName:     text('full_name').notNull(),
  role:         text('role').notNull().default('agent'),
  createdAt:    timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  roleCheck: check('admin_role_check', sql`${t.role} in ('agent','superadmin')`),
}));

export const kycAuditLog = pgTable('kyc_audit_log', {
  id:        uuid('id').primaryKey().defaultRandom(),
  kycId:     uuid('kyc_id').references(() => kycSubmissions.id, { onDelete: 'cascade' }).notNull(),
  adminId:   uuid('admin_id').references(() => adminUsers.id).notNull(),
  action:    text('action').notNull(),
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  actionCheck: check('audit_action_check', sql`${t.action} in ('viewed','approved','rejected')`),
}));
