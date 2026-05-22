CREATE TABLE IF NOT EXISTS "notif_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"waitlist_id" uuid,
	"channel" text NOT NULL,
	"status" text NOT NULL,
	"provider_msgid" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "waitlist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone" text NOT NULL,
	"role" text NOT NULL,
	"city" text NOT NULL,
	"locale" text DEFAULT 'fr' NOT NULL,
	"utm_source" text,
	"utm_campaign" text,
	"utm_medium" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "waitlist_phone_unique" UNIQUE("phone"),
	CONSTRAINT "waitlist_role_check" CHECK ("waitlist"."role" in ('host','guest','both'))
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "notif_log" ADD CONSTRAINT "notif_log_waitlist_id_waitlist_id_fk" FOREIGN KEY ("waitlist_id") REFERENCES "public"."waitlist"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "waitlist_created_at_idx" ON "waitlist" USING btree ("created_at" DESC NULLS LAST);

-- Trigger: emit pg_notify on every new waitlist row
CREATE TRIGGER waitlist_inserted_notify
  AFTER INSERT ON waitlist
  FOR EACH ROW EXECUTE FUNCTION notify_waitlist_inserted();