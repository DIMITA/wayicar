import { MigrationInterface, QueryRunner } from 'typeorm';

export class Wf37Referrals1798660560028 implements MigrationInterface {
  name = 'Wf37Referrals1798660560028';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "coupons" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "code" character varying(20) NOT NULL, "label" character varying(200) NOT NULL, "amount" integer NOT NULL, "maxRedemptions" integer NOT NULL, "redemptions" integer NOT NULL DEFAULT '0', "newUsersOnly" boolean NOT NULL DEFAULT false, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "creditValidityDays" integer NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'PENDING', "createdBy" uuid NOT NULL, "approvedBy" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_e025109230e82925843f2a14c48" UNIQUE ("code"), CONSTRAINT "ck_coupons_amount" CHECK ("amount" > 0 AND "maxRedemptions" > 0), CONSTRAINT "PK_d7ea8864a0150183770f3e9a8cb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "coupon_redemptions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "couponId" uuid NOT NULL, "userId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5086813ea980d21dbeb190ed0a7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_coupon_redemptions_user" ON "coupon_redemptions"  ("couponId", "userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "referral_codes" ("userId" uuid NOT NULL, "code" character varying(12) NOT NULL, CONSTRAINT "UQ_adda7b9deda346ff710695f4968" UNIQUE ("code"), CONSTRAINT "PK_e407dad46cd0f7330efdec7aac5" PRIMARY KEY ("userId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "referrals" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "referrerId" uuid NOT NULL, "refereeId" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'PENDING', "referrerAmount" integer NOT NULL, "refereeAmount" integer NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "bookingId" uuid, "referrerRewarded" integer, "closedAt" TIMESTAMP WITH TIME ZONE, "decidedBy" uuid, "decisionReason" character varying(300), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_70ff19adfe86eac7f48e1524973" UNIQUE ("refereeId"), CONSTRAINT "ck_referrals_distinct" CHECK ("referrerId" <> "refereeId"), CONSTRAINT "PK_ea9980e34f738b6252817326c08" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_628a3a742e2cca2d3b358ec950" ON "referrals"  ("status", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_55282d6de1abbcebd66631e5dd" ON "referrals"  ("referrerId", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "FK_26b8ad24ace2974b2b6c2047d3a" FOREIGN KEY ("couponId") REFERENCES "coupons"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "FK_21b5ef20634735e39029e178e7e" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "referral_codes" ADD CONSTRAINT "FK_e407dad46cd0f7330efdec7aac5" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "referrals" ADD CONSTRAINT "FK_59de462f9ce130da142e3b5a9f4" FOREIGN KEY ("referrerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "referrals" ADD CONSTRAINT "FK_70ff19adfe86eac7f48e1524973" FOREIGN KEY ("refereeId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "referrals" DROP CONSTRAINT "FK_70ff19adfe86eac7f48e1524973"`,
    );
    await queryRunner.query(
      `ALTER TABLE "referrals" DROP CONSTRAINT "FK_59de462f9ce130da142e3b5a9f4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "referral_codes" DROP CONSTRAINT "FK_e407dad46cd0f7330efdec7aac5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_redemptions" DROP CONSTRAINT "FK_21b5ef20634735e39029e178e7e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "coupon_redemptions" DROP CONSTRAINT "FK_26b8ad24ace2974b2b6c2047d3a"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_55282d6de1abbcebd66631e5dd"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_628a3a742e2cca2d3b358ec950"`);
    await queryRunner.query(`DROP TABLE "referrals"`);
    await queryRunner.query(`DROP TABLE "referral_codes"`);
    await queryRunner.query(`DROP INDEX "public"."uq_coupon_redemptions_user"`);
    await queryRunner.query(`DROP TABLE "coupon_redemptions"`);
    await queryRunner.query(`DROP TABLE "coupons"`);
  }
}
