import { pgTable, uuid, text, integer, boolean, numeric, jsonb, date, timestamp, check, unique, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './users';

export const vehicles = pgTable('vehicles', {
  id:                  uuid('id').primaryKey().defaultRandom(),
  hostUserId:          uuid('host_user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  make:                text('make').notNull(),
  model:               text('model').notNull(),
  year:                integer('year').notNull(),
  plateNumber:         text('plate_number').notNull().unique(),
  mileageKm:           integer('mileage_km').notNull(),
  fuelType:            text('fuel_type').notNull(),
  transmission:        text('transmission').notNull(),
  seats:               integer('seats').notNull(),
  acAvailable:         boolean('ac_available').notNull(),
  equipment:           jsonb('equipment').notNull().default(sql`'[]'::jsonb`),
  kmIncludedPerDay:    integer('km_included_per_day').notNull().default(200),
  extraKmPriceFcfa:    integer('extra_km_price_fcfa').notNull().default(0),
  smokingForbidden:    boolean('smoking_forbidden').notNull().default(true),
  petsForbidden:       boolean('pets_forbidden').notNull().default(false),
  dailyPriceFcfa:      integer('daily_price_fcfa').notNull(),
  withDriverAvailable: boolean('with_driver_available').notNull().default(false),
  driverDailyPriceFcfa:integer('driver_daily_price_fcfa'),
  pickupAddress:       text('pickup_address').notNull(),
  pickupLat:           numeric('pickup_lat', { precision: 9, scale: 6 }),
  pickupLng:           numeric('pickup_lng', { precision: 9, scale: 6 }),
  deliveryRadiusKm:    integer('delivery_radius_km').notNull().default(0),
  status:              text('status').notNull().default('pending'),
  rejectReason:        text('reject_reason'),
  agentId:             uuid('agent_id'),
  reviewedAt:          timestamp('reviewed_at', { withTimezone: true }),
  createdAt:           timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt:           timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  hostIdx:           index('vehicles_host_idx').on(t.hostUserId),
  statusIdx:         index('vehicles_status_idx').on(t.status),
  fuelCheck:         check('vehicles_fuel_check', sql`${t.fuelType} in ('essence','diesel','hybrid','electric')`),
  transmissionCheck: check('vehicles_transmission_check', sql`${t.transmission} in ('manual','auto')`),
  statusCheck:       check('vehicles_status_check', sql`${t.status} in ('pending','approved','rejected')`),
  driverPriceCheck:  check('vehicles_driver_price_check',
                       sql`(${t.withDriverAvailable} = false) OR (${t.driverDailyPriceFcfa} IS NOT NULL)`),
}));

export const vehiclePhotos = pgTable('vehicle_photos', {
  id:        uuid('id').primaryKey().defaultRandom(),
  vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'cascade' }).notNull(),
  slot:      text('slot').notNull(),
  url:       text('url').notNull(),
  orderIdx:  integer('order_idx').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  slotCheck:         check('vehicle_photos_slot_check', sql`${t.slot} in ('front','rear','left','right','interior_front','interior_rear')`),
  vehicleSlotUnique: unique('vehicle_photos_vehicle_slot_unique').on(t.vehicleId, t.slot),
}));

export const vehicleAvailability = pgTable('vehicle_availability', {
  id:        uuid('id').primaryKey().defaultRandom(),
  vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'cascade' }).notNull(),
  date:      date('date').notNull(),
  status:    text('status').notNull().default('blocked'),
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  vehicleDateUnique: unique('availability_vehicle_date_unique').on(t.vehicleId, t.date),
  statusCheck:       check('availability_status_check', sql`${t.status} in ('blocked')`),
}));

export const vehicleAuditLog = pgTable('vehicle_audit_log', {
  id:        uuid('id').primaryKey().defaultRandom(),
  vehicleId: uuid('vehicle_id').references(() => vehicles.id, { onDelete: 'cascade' }).notNull(),
  adminId:   uuid('admin_id').notNull(),
  action:    text('action').notNull(),
  reason:    text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  actionCheck: check('vehicle_audit_action_check', sql`${t.action} in ('viewed','approved','rejected')`),
}));

export type VehicleRow = typeof vehicles.$inferSelect;
export type VehicleInsert = typeof vehicles.$inferInsert;
export type VehiclePhotoRow = typeof vehiclePhotos.$inferSelect;
export type VehiclePhotoInsert = typeof vehiclePhotos.$inferInsert;
export type VehicleAvailabilityRow = typeof vehicleAvailability.$inferSelect;
export type VehicleAuditLogRow = typeof vehicleAuditLog.$inferSelect;
