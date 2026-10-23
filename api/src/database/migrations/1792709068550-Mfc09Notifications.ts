import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc09Notifications1792709068550 implements MigrationInterface {
  name = 'Mfc09Notifications1792709068550';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "notifications" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "template" character varying(60), "templateVersion" integer NOT NULL DEFAULT '1', "category" character varying(20) NOT NULL, "priority" character varying(10) NOT NULL, "title" character varying(200) NOT NULL, "body" text NOT NULL, "linkType" character varying(20), "linkId" character varying(64), "status" character varying(10) NOT NULL DEFAULT 'UNREAD', "readAt" TIMESTAMP WITH TIME ZONE, "archivedAt" TIMESTAMP WITH TIME ZONE, "deletedAt" TIMESTAMP WITH TIME ZONE, "eventKey" character varying(200), "campaignId" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c88d5f4d440b589d640b7a1ddb" ON "notifications"  ("campaignId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_notifications_event_key" ON "notifications"  ("userId", "eventKey") WHERE "eventKey" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_21e65af2f4f242d4c85a92aff4" ON "notifications"  ("userId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_campaigns" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "type" character varying(20) NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'DRAFT', "title" character varying(120) NOT NULL, "body" text NOT NULL, "channels" jsonb NOT NULL, "segment" jsonb NOT NULL DEFAULT '{}', "scheduledAt" TIMESTAMP WITH TIME ZONE, "fingerprint" character varying(64) NOT NULL, "authorId" uuid NOT NULL, "approvedBy" uuid, "approvedAt" TIMESTAMP WITH TIME ZONE, "recipientsCount" integer NOT NULL DEFAULT '0', "processedCount" integer NOT NULL DEFAULT '0', "cursor" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "startedAt" TIMESTAMP WITH TIME ZONE, "completedAt" TIMESTAMP WITH TIME ZONE, "cancelledAt" TIMESTAMP WITH TIME ZONE, "statusReason" text, CONSTRAINT "PK_6bd3e0649c6f3fb8caa63dd39ea" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fbbe0d65e3ddcb23d16f3d25a1" ON "notification_campaigns"  ("fingerprint", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_deliveries" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "notificationId" uuid NOT NULL, "userId" uuid NOT NULL, "channel" character varying(10) NOT NULL, "destination" character varying(255), "status" character varying(10) NOT NULL DEFAULT 'PENDING', "attempts" integer NOT NULL DEFAULT '0', "nextAttemptAt" TIMESTAMP WITH TIME ZONE, "lockedUntil" TIMESTAMP WITH TIME ZONE, "lastErrorCode" character varying(40), "lastErrorMessage" character varying(500), "providerMessageId" character varying(200), "fallbackOf" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "sentAt" TIMESTAMP WITH TIME ZONE, "deliveredAt" TIMESTAMP WITH TIME ZONE, "readAt" TIMESTAMP WITH TIME ZONE, "failedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_81daeff81f237bd384f7cfc4a4c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_480dc696b3c108f40b394d65fa" ON "notification_deliveries"  ("notificationId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b1e629fa57c56b2ed4f310fa4a" ON "notification_deliveries"  ("providerMessageId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_61b17ef9eca6c3c6205fa52a04" ON "notification_deliveries"  ("userId", "channel", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b541b43c798aa5f82e4f4aef22" ON "notification_deliveries"  ("status", "nextAttemptAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "notificationId" uuid, "deliveryId" uuid, "campaignId" uuid, "type" character varying(30) NOT NULL, "actorId" uuid, "actorRole" character varying(10) NOT NULL, "details" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_5b828caf9bd52c7e580f5768b14" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4d0a25f39beef99283724f92be" ON "notification_events"  ("campaignId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_59976ae01eabadb91dcd704460" ON "notification_events"  ("notificationId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_preference_changes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "actorId" uuid NOT NULL, "actorRole" character varying(10) NOT NULL, "reset" boolean NOT NULL DEFAULT false, "before" jsonb NOT NULL, "after" jsonb NOT NULL, "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_0900a55919a9522295f4c1db138" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_34182c9aeec31d631a948e92ac" ON "notification_preference_changes"  ("userId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_preferences" ("userId" uuid NOT NULL, "channels" jsonb NOT NULL, "categories" jsonb NOT NULL, "language" character varying(5) NOT NULL, "quietHours" jsonb, "version" integer NOT NULL DEFAULT '1', "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "updatedBy" uuid, CONSTRAINT "PK_b70c44e8b00757584a393225593" PRIMARY KEY ("userId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "notification_template_versions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "template" character varying(60) NOT NULL, "version" integer NOT NULL, "subject" character varying(200) NOT NULL, "body" text NOT NULL, "active" boolean NOT NULL DEFAULT false, "authorId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_5d34bd717f8542f68634f9a4783" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_notification_template_active" ON "notification_template_versions"  ("template") WHERE "active"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_4207e986a0aec3a0af1da953da" ON "notification_template_versions"  ("template", "version") `,
    );
    await queryRunner.query(
      `CREATE TABLE "push_devices" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "token" character varying(4096) NOT NULL, "platform" character varying(10) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "lastSeenAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_f847e055cb2f1c758694dd9b480" UNIQUE ("token"), CONSTRAINT "PK_46b68decfd1164e1a796f48dc4a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_22a1b129dd4362e82805c08785" ON "push_devices"  ("userId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_deliveries" ADD CONSTRAINT "FK_480dc696b3c108f40b394d65faf" FOREIGN KEY ("notificationId") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE FUNCTION notification_events_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'notification_events est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER notification_events_append_only BEFORE UPDATE OR DELETE ON "notification_events" FOR EACH ROW EXECUTE FUNCTION notification_events_append_only()`,
    );
    await queryRunner.query(
      `CREATE FUNCTION notification_preference_changes_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'notification_preference_changes est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER notification_preference_changes_append_only BEFORE UPDATE OR DELETE ON "notification_preference_changes" FOR EACH ROW EXECUTE FUNCTION notification_preference_changes_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER notification_events_append_only ON "notification_events"`,
    );
    await queryRunner.query(`DROP FUNCTION notification_events_append_only()`);
    await queryRunner.query(
      `DROP TRIGGER notification_preference_changes_append_only ON "notification_preference_changes"`,
    );
    await queryRunner.query(`DROP FUNCTION notification_preference_changes_append_only()`);
    await queryRunner.query(
      `ALTER TABLE "notification_deliveries" DROP CONSTRAINT "FK_480dc696b3c108f40b394d65faf"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_22a1b129dd4362e82805c08785"`);
    await queryRunner.query(`DROP TABLE "push_devices"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4207e986a0aec3a0af1da953da"`);
    await queryRunner.query(`DROP INDEX "public"."uq_notification_template_active"`);
    await queryRunner.query(`DROP TABLE "notification_template_versions"`);
    await queryRunner.query(`DROP TABLE "notification_preferences"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_34182c9aeec31d631a948e92ac"`);
    await queryRunner.query(`DROP TABLE "notification_preference_changes"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_59976ae01eabadb91dcd704460"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4d0a25f39beef99283724f92be"`);
    await queryRunner.query(`DROP TABLE "notification_events"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b541b43c798aa5f82e4f4aef22"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_61b17ef9eca6c3c6205fa52a04"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b1e629fa57c56b2ed4f310fa4a"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_480dc696b3c108f40b394d65fa"`);
    await queryRunner.query(`DROP TABLE "notification_deliveries"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_fbbe0d65e3ddcb23d16f3d25a1"`);
    await queryRunner.query(`DROP TABLE "notification_campaigns"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_21e65af2f4f242d4c85a92aff4"`);
    await queryRunner.query(`DROP INDEX "public"."uq_notifications_event_key"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c88d5f4d440b589d640b7a1ddb"`);
    await queryRunner.query(`DROP TABLE "notifications"`);
  }
}
