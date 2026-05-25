CREATE TABLE IF NOT EXISTS "vehicle_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"admin_id" uuid NOT NULL,
	"action" text NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_audit_action_check" CHECK ("vehicle_audit_log"."action" in ('viewed','approved','rejected'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_availability" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"date" date NOT NULL,
	"status" text DEFAULT 'blocked' NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "availability_vehicle_date_unique" UNIQUE("vehicle_id","date"),
	CONSTRAINT "availability_status_check" CHECK ("vehicle_availability"."status" in ('blocked'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicle_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"slot" text NOT NULL,
	"url" text NOT NULL,
	"order_idx" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_photos_vehicle_slot_unique" UNIQUE("vehicle_id","slot"),
	CONSTRAINT "vehicle_photos_slot_check" CHECK ("vehicle_photos"."slot" in ('front','rear','left','right','interior_front','interior_rear'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"host_user_id" uuid NOT NULL,
	"make" text NOT NULL,
	"model" text NOT NULL,
	"year" integer NOT NULL,
	"plate_number" text NOT NULL,
	"mileage_km" integer NOT NULL,
	"fuel_type" text NOT NULL,
	"transmission" text NOT NULL,
	"seats" integer NOT NULL,
	"ac_available" boolean NOT NULL,
	"equipment" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"km_included_per_day" integer DEFAULT 200 NOT NULL,
	"extra_km_price_fcfa" integer DEFAULT 0 NOT NULL,
	"smoking_forbidden" boolean DEFAULT true NOT NULL,
	"pets_forbidden" boolean DEFAULT false NOT NULL,
	"daily_price_fcfa" integer NOT NULL,
	"with_driver_available" boolean DEFAULT false NOT NULL,
	"driver_daily_price_fcfa" integer,
	"pickup_address" text NOT NULL,
	"pickup_lat" numeric(9, 6),
	"pickup_lng" numeric(9, 6),
	"delivery_radius_km" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"reject_reason" text,
	"agent_id" uuid,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicles_plate_number_unique" UNIQUE("plate_number"),
	CONSTRAINT "vehicles_fuel_check" CHECK ("vehicles"."fuel_type" in ('essence','diesel','hybrid','electric')),
	CONSTRAINT "vehicles_transmission_check" CHECK ("vehicles"."transmission" in ('manual','auto')),
	CONSTRAINT "vehicles_status_check" CHECK ("vehicles"."status" in ('pending','approved','rejected')),
	CONSTRAINT "vehicles_driver_price_check" CHECK (("vehicles"."with_driver_available" = false) OR ("vehicles"."driver_daily_price_fcfa" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicle_audit_log" ADD CONSTRAINT "vehicle_audit_log_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicle_availability" ADD CONSTRAINT "vehicle_availability_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicle_photos" ADD CONSTRAINT "vehicle_photos_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_host_user_id_users_id_fk" FOREIGN KEY ("host_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicles_host_idx" ON "vehicles" USING btree ("host_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicles_status_idx" ON "vehicles" USING btree ("status");