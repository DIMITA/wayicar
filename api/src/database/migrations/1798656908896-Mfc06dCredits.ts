import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc06dCredits1798656908896 implements MigrationInterface {
  name = 'Mfc06dCredits1798656908896';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "wallet_credits" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "key" character varying(120) NOT NULL, "userId" uuid NOT NULL, "amount" integer NOT NULL, "reason" character varying(300) NOT NULL, "grantedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "validityDays" integer, "expiresAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "ck_wallet_credits_amount" CHECK ("amount" > 0), CONSTRAINT "PK_fa1ca852a4eb544e20640cd076d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7fe46d4980315a4def9dfbf94f" ON "wallet_credits"  ("expiresAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c4f163b1341d85c611a7bbf3c0" ON "wallet_credits"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_wallet_credits_key" ON "wallet_credits"  ("key") `,
    );
    await queryRunner.query(
      `ALTER TABLE "wallet_adjustments" ADD "kind" character varying(20) NOT NULL DEFAULT 'CORRECTION'`,
    );
    await queryRunner.query(`ALTER TABLE "wallet_adjustments" ADD "validityDays" integer`);
    await queryRunner.query(
      `ALTER TABLE "wallet_adjustments" ADD CONSTRAINT "ck_wallet_adjustments_credit" CHECK ("kind" <> 'CREDIT' OR "amount" > 0)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "wallet_adjustments" DROP CONSTRAINT "ck_wallet_adjustments_credit"`,
    );
    await queryRunner.query(`ALTER TABLE "wallet_adjustments" DROP COLUMN "validityDays"`);
    await queryRunner.query(`ALTER TABLE "wallet_adjustments" DROP COLUMN "kind"`);
    await queryRunner.query(`DROP INDEX "public"."uq_wallet_credits_key"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c4f163b1341d85c611a7bbf3c0"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7fe46d4980315a4def9dfbf94f"`);
    await queryRunner.query(`DROP TABLE "wallet_credits"`);
  }
}
