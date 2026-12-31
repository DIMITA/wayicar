import { MigrationInterface, QueryRunner } from 'typeorm';

export class ContractsInsurersAndBankPayouts1798695667588 implements MigrationInterface {
  name = 'ContractsInsurersAndBankPayouts1798695667588';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "insurer_claims" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "disputeId" uuid NOT NULL, "status" character varying(10) NOT NULL, "insurer" character varying(120) NOT NULL, "policyNumber" character varying(60), "claimNumber" character varying(60), "claimedAmount" integer, "settledAmount" integer, "note" character varying(1000), "createdById" uuid NOT NULL, "sentAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "answeredAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_cb770084fb1b4d19843d05adc4d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_insurer_claims_open" ON "insurer_claims"  ("disputeId") WHERE "status" IN ('SENT', 'ACCEPTED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "contract_documents" ADD "language" character varying(2) NOT NULL DEFAULT 'fr'`,
    );
    await queryRunner.query(
      `ALTER TABLE "manual_transfers" ADD "holderName" character varying(100)`,
    );
    await queryRunner.query(
      `ALTER TABLE "insurer_claims" ADD CONSTRAINT "FK_638301b1d0e3db94fd442c3cb2a" FOREIGN KEY ("disputeId") REFERENCES "disputes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "insurer_claims" DROP CONSTRAINT "FK_638301b1d0e3db94fd442c3cb2a"`,
    );
    await queryRunner.query(`ALTER TABLE "manual_transfers" DROP COLUMN "holderName"`);
    await queryRunner.query(`ALTER TABLE "contract_documents" DROP COLUMN "language"`);
    await queryRunner.query(`DROP INDEX "public"."uq_insurer_claims_open"`);
    await queryRunner.query(`DROP TABLE "insurer_claims"`);
  }
}
