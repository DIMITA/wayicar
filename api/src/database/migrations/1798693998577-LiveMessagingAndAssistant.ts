import { MigrationInterface, QueryRunner } from 'typeorm';

export class LiveMessagingAndAssistant1798693998577 implements MigrationInterface {
  name = 'LiveMessagingAndAssistant1798693998577';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "user_presences" ("userId" uuid NOT NULL, "lastSeenAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_9b262a61f217e2600c978ae957a" PRIMARY KEY ("userId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "ai_usages" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "use" character varying(12) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_aa66ccf6db0ddb02b4983677df6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b3032350a38394e71a4642e0bc" ON "ai_usages"  ("userId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "message_translations" ("messageId" uuid NOT NULL, "language" character varying(2) NOT NULL, "text" text NOT NULL, CONSTRAINT "PK_3d9ffd4f4ff9562db79ac22807c" PRIMARY KEY ("messageId", "language"))`,
    );
    await queryRunner.query(`ALTER TABLE "booking_messages" ADD "durationMs" integer`);
    await queryRunner.query(
      `ALTER TABLE "messaging_preferences" ADD "autoTranslate" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(`ALTER TABLE "reviews" ADD "aiCheckedAt" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(
      `ALTER TABLE "user_presences" ADD CONSTRAINT "FK_9b262a61f217e2600c978ae957a" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "message_translations" ADD CONSTRAINT "FK_9066ff33999ef7c5d7fe0c9865f" FOREIGN KEY ("messageId") REFERENCES "booking_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "message_translations" DROP CONSTRAINT "FK_9066ff33999ef7c5d7fe0c9865f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_presences" DROP CONSTRAINT "FK_9b262a61f217e2600c978ae957a"`,
    );
    await queryRunner.query(`ALTER TABLE "reviews" DROP COLUMN "aiCheckedAt"`);
    await queryRunner.query(`ALTER TABLE "messaging_preferences" DROP COLUMN "autoTranslate"`);
    await queryRunner.query(`ALTER TABLE "booking_messages" DROP COLUMN "durationMs"`);
    await queryRunner.query(`DROP TABLE "message_translations"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b3032350a38394e71a4642e0bc"`);
    await queryRunner.query(`DROP TABLE "ai_usages"`);
    await queryRunner.query(`DROP TABLE "user_presences"`);
  }
}
