import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc06Kkiapay1798644992202 implements MigrationInterface {
  name = 'Mfc06Kkiapay1798644992202';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "manual_transfers" ("id" uuid NOT NULL, "operation" character varying(20) NOT NULL, "status" character varying(20) NOT NULL, "amount" integer NOT NULL, "chargeReference" character varying(100), "operator" character varying(20), "phoneEncrypted" text, "externalReference" character varying(100), "failureReason" character varying(100), "declaredBy" uuid, "declaredAt" TIMESTAMP WITH TIME ZONE, "confirmedBy" uuid, "closedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_manual_transfers_two_people" CHECK ("confirmedBy" IS NULL OR "confirmedBy" <> "declaredBy"), CONSTRAINT "ck_manual_transfers_amount" CHECK ("amount" > 0), CONSTRAINT "PK_f45615112c19545636eb32aab91" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a51d37b86122b9128f4accb42a" ON "manual_transfers"  ("status", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_manual_transfers_external_reference" ON "manual_transfers"  ("externalReference") WHERE "externalReference" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "refund_requests" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingId" uuid NOT NULL, "status" character varying(20) NOT NULL, "rentalAmount" integer NOT NULL, "serviceFeeAmount" integer NOT NULL DEFAULT '0', "reason" character varying(30) NOT NULL, "comment" character varying(500), "requestedBy" uuid NOT NULL, "decidedBy" uuid, "decisionComment" character varying(500), "decidedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_refund_requests_amounts" CHECK ("rentalAmount" >= 0 AND "serviceFeeAmount" >= 0), CONSTRAINT "PK_00c88ecd40a63abe92a3dc69897" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c00ef94536f65f30e7f00ebd8a" ON "refund_requests"  ("bookingId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_384c381a8e59e63c4bd22d1de7" ON "refund_requests"  ("status", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_transactions" ADD "providerFee" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "refund_requests" ADD CONSTRAINT "FK_c00ef94536f65f30e7f00ebd8a4" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "refund_requests" DROP CONSTRAINT "FK_c00ef94536f65f30e7f00ebd8a4"`,
    );
    await queryRunner.query(`ALTER TABLE "payment_transactions" DROP COLUMN "providerFee"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_384c381a8e59e63c4bd22d1de7"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c00ef94536f65f30e7f00ebd8a"`);
    await queryRunner.query(`DROP TABLE "refund_requests"`);
    await queryRunner.query(`DROP INDEX "public"."uq_manual_transfers_external_reference"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a51d37b86122b9128f4accb42a"`);
    await queryRunner.query(`DROP TABLE "manual_transfers"`);
  }
}
