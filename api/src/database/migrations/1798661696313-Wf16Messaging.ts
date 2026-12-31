import { MigrationInterface, QueryRunner } from 'typeorm';

export class Wf16Messaging1798661696313 implements MigrationInterface {
  name = 'Wf16Messaging1798661696313';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "booking_messages" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "sequence" BIGSERIAL NOT NULL, "bookingId" uuid NOT NULL, "authorId" uuid NOT NULL, "recipientId" uuid NOT NULL, "body" character varying(2000), "masked" boolean NOT NULL DEFAULT false, "automatic" boolean NOT NULL DEFAULT false, "storageKey" character varying(120), "mime" character varying(40), "bytes" integer, "sha256" character(64), "readAt" TIMESTAMP WITH TIME ZONE, "hiddenAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_booking_messages_content" CHECK ("body" IS NOT NULL OR "storageKey" IS NOT NULL), CONSTRAINT "PK_b91a56d40d232a92ccba4432ebc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d5677ae3dc8046deadb8e0cae8" ON "booking_messages"  ("bookingId", "sequence") `,
    );
    await queryRunner.query(
      `CREATE TABLE "conversation_settings" ("bookingId" uuid NOT NULL, "userId" uuid NOT NULL, "pinned" boolean NOT NULL DEFAULT false, "archived" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_eb73f648a28f22d901269a2f41e" PRIMARY KEY ("bookingId", "userId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_blocks" ("blockerId" uuid NOT NULL, "blockedId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_user_blocks_distinct" CHECK ("blockerId" <> "blockedId"), CONSTRAINT "PK_fc74151c76df192714f76b2a2e1" PRIMARY KEY ("blockerId", "blockedId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "messaging_preferences" ("userId" uuid NOT NULL, "quickReplies" jsonb NOT NULL DEFAULT '[]', "autoReply" character varying(500), CONSTRAINT "PK_fbc9e10a314fe4e39af902698be" PRIMARY KEY ("userId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "message_reports" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "messageId" uuid NOT NULL, "reporterId" uuid NOT NULL, "reason" character varying(500) NOT NULL, "status" character varying(12) NOT NULL DEFAULT 'PENDING', "decidedBy" uuid, "decisionReason" character varying(500), "decidedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_59df246edfc1d9203ff93886000" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_82faaa44a23d4e62de012d4f7f" ON "message_reports"  ("status", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_message_reports_reporter" ON "message_reports"  ("messageId", "reporterId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_messages" ADD CONSTRAINT "FK_b77b7cade1fa8c5af3149743b9f" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_messages" ADD CONSTRAINT "FK_d4e962e4f22c679345787e42a55" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversation_settings" ADD CONSTRAINT "FK_3d30807810a6fa7cb2ff6242f71" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "messaging_preferences" ADD CONSTRAINT "FK_fbc9e10a314fe4e39af902698be" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "message_reports" ADD CONSTRAINT "FK_7078835e4cc127f9394f40ac6e7" FOREIGN KEY ("messageId") REFERENCES "booking_messages"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "message_reports" DROP CONSTRAINT "FK_7078835e4cc127f9394f40ac6e7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "messaging_preferences" DROP CONSTRAINT "FK_fbc9e10a314fe4e39af902698be"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversation_settings" DROP CONSTRAINT "FK_3d30807810a6fa7cb2ff6242f71"`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_messages" DROP CONSTRAINT "FK_d4e962e4f22c679345787e42a55"`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_messages" DROP CONSTRAINT "FK_b77b7cade1fa8c5af3149743b9f"`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_message_reports_reporter"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_82faaa44a23d4e62de012d4f7f"`);
    await queryRunner.query(`DROP TABLE "message_reports"`);
    await queryRunner.query(`DROP TABLE "messaging_preferences"`);
    await queryRunner.query(`DROP TABLE "user_blocks"`);
    await queryRunner.query(`DROP TABLE "conversation_settings"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d5677ae3dc8046deadb8e0cae8"`);
    await queryRunner.query(`DROP TABLE "booking_messages"`);
  }
}
