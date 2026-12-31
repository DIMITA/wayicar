import { MigrationInterface, QueryRunner } from 'typeorm';

export class ContractShares1798668125030 implements MigrationInterface {
  name = 'ContractShares1798668125030';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "contract_shares" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "documentId" uuid NOT NULL, "createdBy" uuid NOT NULL, "tokenHash" character varying(64) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "revokedAt" TIMESTAMP WITH TIME ZONE, "openings" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_28a3a412a4ee6d9d3cdfe501c88" UNIQUE ("tokenHash"), CONSTRAINT "PK_132c9470b22dadbcca4df55c5c8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d902d59391958deab3e0b0216e" ON "contract_shares"  ("documentId") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_d902d59391958deab3e0b0216e"`);
    await queryRunner.query(`DROP TABLE "contract_shares"`);
  }
}
