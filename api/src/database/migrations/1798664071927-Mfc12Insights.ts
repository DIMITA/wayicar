import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc12Insights1798664071927 implements MigrationInterface {
  name = 'Mfc12Insights1798664071927';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "owner_dashboard_preferences" ("ownerId" uuid NOT NULL, "views" jsonb NOT NULL, "monthlyRevenueGoal" integer, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a720bbcb4e030fddf8bee7d9f8c" PRIMARY KEY ("ownerId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "owner_advice_decisions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "key" character varying(80) NOT NULL, "type" character varying(30) NOT NULL, "vehicleId" uuid, "title" character varying(200) NOT NULL, "explanation" text NOT NULL, "action" jsonb, "applied" boolean NOT NULL, "decidedAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_a59e3b42f495ad513039f09390e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_acfe714f0e550f0bdffc1ad3c6" ON "owner_advice_decisions"  ("ownerId", "decidedAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "owner_reports" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "type" character varying(20) NOT NULL, "format" character varying(5) NOT NULL, "from" date NOT NULL, "to" date NOT NULL, "vehicleId" uuid, "rowCount" integer NOT NULL, "storageKey" character varying(120), "scheduleId" uuid, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "downloadedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_dec7846cbd912822eecf6f0c7cd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_81db64fe6803478b61c8beee1d" ON "owner_reports"  ("ownerId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "owner_report_schedules" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "type" character varying(20) NOT NULL, "format" character varying(5) NOT NULL, "frequency" character varying(10) NOT NULL, "nextRunOn" date NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_54ecd8067d73708d3c57d1b130f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_564f4eb9e844457794c7edda7d" ON "owner_report_schedules"  ("ownerId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7e4cb55ebc27ce7e9e90e5cbe0" ON "owner_report_schedules"  ("nextRunOn") `,
    );
    await queryRunner.query(
      `ALTER TABLE "owner_dashboard_preferences" ADD CONSTRAINT "FK_a720bbcb4e030fddf8bee7d9f8c" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "owner_advice_decisions" ADD CONSTRAINT "FK_eb8ff4993b2d0e5109564d28ac9" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "owner_reports" ADD CONSTRAINT "FK_64430c1af582f4a17eca0e22697" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "owner_report_schedules" ADD CONSTRAINT "FK_564f4eb9e844457794c7edda7dc" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "owner_report_schedules" DROP CONSTRAINT "FK_564f4eb9e844457794c7edda7dc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "owner_reports" DROP CONSTRAINT "FK_64430c1af582f4a17eca0e22697"`,
    );
    await queryRunner.query(
      `ALTER TABLE "owner_advice_decisions" DROP CONSTRAINT "FK_eb8ff4993b2d0e5109564d28ac9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "owner_dashboard_preferences" DROP CONSTRAINT "FK_a720bbcb4e030fddf8bee7d9f8c"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_7e4cb55ebc27ce7e9e90e5cbe0"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_564f4eb9e844457794c7edda7d"`);
    await queryRunner.query(`DROP TABLE "owner_report_schedules"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_81db64fe6803478b61c8beee1d"`);
    await queryRunner.query(`DROP TABLE "owner_reports"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_acfe714f0e550f0bdffc1ad3c6"`);
    await queryRunner.query(`DROP TABLE "owner_advice_decisions"`);
    await queryRunner.query(`DROP TABLE "owner_dashboard_preferences"`);
  }
}
