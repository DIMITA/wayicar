import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc06bWallet1798655270846 implements MigrationInterface {
  name = 'Mfc06bWallet1798655270846';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "wallets" ("userId" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'ACTIVE', "statusReason" character varying(300), "refundToWallet" boolean NOT NULL DEFAULT false, "payoutToWallet" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2ecdb33f23e9a6fc392025c0b97" PRIMARY KEY ("userId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "wallet_top_ups" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "status" character varying(20) NOT NULL, "amount" integer NOT NULL, "currency" character(3) NOT NULL DEFAULT 'XOF', "providerFee" integer NOT NULL DEFAULT '0', "operator" character varying(20) NOT NULL, "phoneMasked" character varying(30) NOT NULL, "provider" character varying(20) NOT NULL, "providerReference" character varying(100), "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "failureReason" character varying(100), "closedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_wallet_top_ups_amount" CHECK ("amount" > 0), CONSTRAINT "PK_79309eb20bfffd86c5cd67da5cf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_62b0bb6528b6a9f1dab6742682" ON "wallet_top_ups"  ("status", "expiresAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a1c9fe4d7ec29089a3c8f29ca8" ON "wallet_top_ups"  ("userId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_wallet_top_ups_provider_reference" ON "wallet_top_ups"  ("provider", "providerReference") WHERE "providerReference" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "wallet_withdrawals" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "status" character varying(20) NOT NULL, "amount" integer NOT NULL, "currency" character(3) NOT NULL DEFAULT 'XOF', "operator" character varying(20) NOT NULL, "phoneMasked" character varying(30) NOT NULL, "provider" character varying(20) NOT NULL, "providerReference" character varying(100), "failureReason" character varying(100), "requestedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "completedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "ck_wallet_withdrawals_amount" CHECK ("amount" > 0), CONSTRAINT "PK_8683ec82b0640730c9453d6b859" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_dac744fc4dd94d79755e42a561" ON "wallet_withdrawals"  ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_aca0ef45054d84ff60aeebdccd" ON "wallet_withdrawals"  ("userId", "requestedAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_wallet_withdrawals_provider_reference" ON "wallet_withdrawals"  ("provider", "providerReference") WHERE "providerReference" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "wallet_adjustments" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "amount" integer NOT NULL, "reason" character varying(300) NOT NULL, "status" character varying(20) NOT NULL, "requestedBy" uuid NOT NULL, "decidedBy" uuid, "decidedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_wallet_adjustments_two_people" CHECK ("status" <> 'APPROVED' OR ("decidedBy" IS NOT NULL AND "decidedBy" <> "requestedBy")), CONSTRAINT "ck_wallet_adjustments_amount" CHECK ("amount" <> 0), CONSTRAINT "PK_90ca69047341494f23493c9dcf9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b0b188d8084b800c6c2dbda1bf" ON "wallet_adjustments"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d83409673f80d176c9b35ada30" ON "wallet_adjustments"  ("status", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "wallets" ADD CONSTRAINT "FK_2ecdb33f23e9a6fc392025c0b97" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "wallets" DROP CONSTRAINT "FK_2ecdb33f23e9a6fc392025c0b97"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_d83409673f80d176c9b35ada30"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b0b188d8084b800c6c2dbda1bf"`);
    await queryRunner.query(`DROP TABLE "wallet_adjustments"`);
    await queryRunner.query(`DROP INDEX "public"."uq_wallet_withdrawals_provider_reference"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_aca0ef45054d84ff60aeebdccd"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_dac744fc4dd94d79755e42a561"`);
    await queryRunner.query(`DROP TABLE "wallet_withdrawals"`);
    await queryRunner.query(`DROP INDEX "public"."uq_wallet_top_ups_provider_reference"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a1c9fe4d7ec29089a3c8f29ca8"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_62b0bb6528b6a9f1dab6742682"`);
    await queryRunner.query(`DROP TABLE "wallet_top_ups"`);
    await queryRunner.query(`DROP TABLE "wallets"`);
  }
}
