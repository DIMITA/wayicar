import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc02Kyc1792446475665 implements MigrationInterface {
  name = 'Mfc02Kyc1792446475665';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "kyc_documents" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "type" character varying(20) NOT NULL, "status" character varying(20) NOT NULL, "kind" character varying(30), "documentNumberHash" character varying(64), "documentNumberLast4" character varying(4), "issuingCountry" character(2), "nationality" character(2), "firstName" character varying(100), "lastName" character varying(100), "birthDate" date, "issueDate" date, "expiryDate" date, "issuingAuthority" character varying(150), "categories" character varying(5) array NOT NULL DEFAULT '{}', "restrictions" character varying(255), "frontKey" character varying(120) NOT NULL, "frontMime" character varying(30) NOT NULL, "backKey" character varying(120), "backMime" character varying(30), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "reviewedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_02e49877f1578e6285f84e57ab6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2a148b7a10dd84fef10e72977a" ON "kyc_documents"  ("documentNumberHash") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_869cedce78547e8fa34bc55616" ON "kyc_documents"  ("userId", "type", "status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "kyc_files" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "status" character varying(30) NOT NULL DEFAULT 'NOT_STARTED', "rejectionCount" integer NOT NULL DEFAULT '0', "appealCount" integer NOT NULL DEFAULT '0', "selfieFailureCount" integer NOT NULL DEFAULT '0', "lockedUntil" TIMESTAMP WITH TIME ZONE, "lastRejectedAt" TIMESTAMP WITH TIME ZONE, "rejectionReason" character varying(40), "userMessage" text, "requestedDocuments" jsonb NOT NULL DEFAULT '[]', "appealMessage" text, "anomalies" jsonb NOT NULL DEFAULT '[]', "submittedAt" TIMESTAMP WITH TIME ZONE, "decidedAt" TIMESTAMP WITH TIME ZONE, "verifiedAt" TIMESTAMP WITH TIME ZONE, "expiresOn" date, "expiryReminderSentAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "REL_eeb87470029165635c87fd32e1" UNIQUE ("userId"), CONSTRAINT "PK_cb7fea70677643f38b1a1938e71" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3e8d3682d52fe30dfc5ab38733" ON "kyc_files"  ("status", "submittedAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "kyc_status_history" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "fileId" uuid NOT NULL, "userId" uuid NOT NULL, "fromStatus" character varying(30) NOT NULL, "toStatus" character varying(30) NOT NULL, "actorId" uuid, "reason" character varying(40), "comment" text, "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT clock_timestamp(), CONSTRAINT "PK_99acfcd4d91f63da9e2444db94d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ae24cc2089f77fac9058a74ce6" ON "kyc_status_history"  ("fileId", "occurredAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc_documents" ADD CONSTRAINT "FK_5582c3140c9cdbc6e5f61e05773" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc_files" ADD CONSTRAINT "FK_eeb87470029165635c87fd32e10" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Journal inviolable (MFC-02G §9) : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION kyc_status_history_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'kyc_status_history est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER kyc_status_history_append_only BEFORE UPDATE OR DELETE ON "kyc_status_history" FOR EACH ROW EXECUTE FUNCTION kyc_status_history_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER kyc_status_history_append_only ON "kyc_status_history"`);
    await queryRunner.query(`DROP FUNCTION kyc_status_history_append_only()`);
    await queryRunner.query(
      `ALTER TABLE "kyc_files" DROP CONSTRAINT "FK_eeb87470029165635c87fd32e10"`,
    );
    await queryRunner.query(
      `ALTER TABLE "kyc_documents" DROP CONSTRAINT "FK_5582c3140c9cdbc6e5f61e05773"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_ae24cc2089f77fac9058a74ce6"`);
    await queryRunner.query(`DROP TABLE "kyc_status_history"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_3e8d3682d52fe30dfc5ab38733"`);
    await queryRunner.query(`DROP TABLE "kyc_files"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_869cedce78547e8fa34bc55616"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_2a148b7a10dd84fef10e72977a"`);
    await queryRunner.query(`DROP TABLE "kyc_documents"`);
  }
}
