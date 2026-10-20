import { MigrationInterface, QueryRunner } from 'typeorm';

const APPEND_ONLY_TABLES = ['ledger_postings', 'ledger_entries', 'receipts'];

export class Mfc06Payments1792472478607 implements MigrationInterface {
  name = 'Mfc06Payments1792472478607';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "ledger_postings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "key" character varying(120) NOT NULL, "type" character varying(30) NOT NULL, "bookingId" uuid, "sourceId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4cdc4ebcb3797412b9d9177df70" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7d708395fc984555db4be1b57e" ON "ledger_postings"  ("bookingId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_ledger_postings_key" ON "ledger_postings"  ("key") `,
    );
    await queryRunner.query(
      `CREATE TABLE "ledger_entries" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "postingId" uuid NOT NULL, "account" character varying(30) NOT NULL, "movement" character varying(30) NOT NULL, "amount" integer NOT NULL, "currency" character(3) NOT NULL DEFAULT 'XOF', "partyId" uuid, "bookingId" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_6efcb84411d3f08b08450ae75d5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5818660c0e997ca5507a6d1317" ON "ledger_entries"  ("postingId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ba9bd6bb7bb70e02b57289729e" ON "ledger_entries"  ("account", "partyId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_dcd7b62a013a10ac1d997303f1" ON "ledger_entries"  ("bookingId", "account") `,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_refunds" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingPaymentId" uuid NOT NULL, "bookingId" uuid NOT NULL, "payeeId" uuid NOT NULL, "kind" character varying(20) NOT NULL, "status" character varying(20) NOT NULL, "amount" integer NOT NULL, "currency" character(3) NOT NULL DEFAULT 'XOF', "lines" jsonb NOT NULL DEFAULT '[]', "depositAmount" integer NOT NULL DEFAULT '0', "retainedAmount" integer NOT NULL DEFAULT '0', "reason" character varying(40) NOT NULL, "failureReason" character varying(100), "completedAt" TIMESTAMP WITH TIME ZONE, "outcomeDeliveredAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_payment_refunds_amounts" CHECK ("amount" >= 0 AND "retainedAmount" >= 0), CONSTRAINT "PK_c33fe9426d69e3d60080c7d2f06" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_74b26775faa1af2c4e797d7127" ON "payment_refunds"  ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d082e6c2b6857768c45426ec22" ON "payment_refunds"  ("bookingId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payment_refunds_booking_payment" ON "payment_refunds"  ("bookingPaymentId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_transactions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingPaymentId" uuid NOT NULL, "bookingId" uuid NOT NULL, "payerId" uuid NOT NULL, "purpose" character varying(20) NOT NULL, "status" character varying(20) NOT NULL, "amount" integer NOT NULL, "currency" character(3) NOT NULL DEFAULT 'XOF', "lines" jsonb NOT NULL DEFAULT '[]', "refundedAmount" integer NOT NULL DEFAULT '0', "method" character varying(20) NOT NULL DEFAULT 'MOBILE_MONEY', "operator" character varying(20) NOT NULL, "payerPhoneMasked" character varying(30) NOT NULL, "provider" character varying(20) NOT NULL, "providerReference" character varying(100), "checkoutUrl" character varying(500), "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "failureReason" character varying(100), "succeededAt" TIMESTAMP WITH TIME ZONE, "closedAt" TIMESTAMP WITH TIME ZONE, "outcomeDeliveredAt" TIMESTAMP WITH TIME ZONE, "lastCheckedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_payment_transactions_amounts" CHECK ("amount" >= 0 AND "refundedAmount" >= 0 AND "refundedAmount" <= "amount"), CONSTRAINT "PK_d32b3c6b0d2c1d22604cbcc8c49" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d9abcf70e69a62097bc3acd166" ON "payment_transactions"  ("status", "expiresAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_841b32f62fdb766da074f3f7fd" ON "payment_transactions"  ("payerId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a88a76363b218bf9d67b2b0023" ON "payment_transactions"  ("bookingId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payment_transactions_provider_reference" ON "payment_transactions"  ("provider", "providerReference") WHERE "providerReference" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payment_transactions_booking_payment" ON "payment_transactions"  ("bookingPaymentId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "payout_accounts" ("ownerId" uuid NOT NULL, "method" character varying(20) NOT NULL DEFAULT 'MOBILE_MONEY', "operator" character varying(20) NOT NULL, "phoneEncrypted" text NOT NULL, "phoneMasked" character varying(30) NOT NULL, "holderName" character varying(100) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_b97b4bbd2bb3fc95271101cef01" PRIMARY KEY ("ownerId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "payout_holds" ("bookingId" uuid NOT NULL, "reason" character varying(300) NOT NULL, "heldBy" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f41dfeee4fdd7d44a54896e6202" PRIMARY KEY ("bookingId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "payouts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "status" character varying(20) NOT NULL, "amount" integer NOT NULL, "currency" character(3) NOT NULL DEFAULT 'XOF', "items" jsonb NOT NULL DEFAULT '[]', "blockers" character varying(40) array NOT NULL DEFAULT '{}', "operator" character varying(20), "recipientPhoneMasked" character varying(30), "provider" character varying(20) NOT NULL, "providerReference" character varying(100), "failureReason" character varying(100), "requestedBy" uuid, "submittedAt" TIMESTAMP WITH TIME ZONE, "completedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_payouts_amount" CHECK ("amount" >= 0), CONSTRAINT "PK_76855dc4f0a6c18c72eea302e87" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3f32ee6d2385d9a8bc0cc92af5" ON "payouts"  ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f9d78dc733e135686ebdecccc9" ON "payouts"  ("ownerId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payouts_provider_reference" ON "payouts"  ("provider", "providerReference") WHERE "providerReference" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payouts_open_owner" ON "payouts"  ("ownerId") WHERE status IN ('HELD', 'READY', 'IN_PROGRESS')`,
    );
    await queryRunner.query(
      `CREATE TABLE "receipts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "number" character varying(30) NOT NULL, "type" character varying(30) NOT NULL, "userId" uuid NOT NULL, "bookingId" uuid, "sourceId" uuid NOT NULL, "amount" integer NOT NULL, "currency" character(3) NOT NULL DEFAULT 'XOF', "details" jsonb NOT NULL, "issuedAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_5e8182d7c29e023da6e1ff33bfe" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b3dab90d8fbb215e7c5d40d6c1" ON "receipts"  ("userId", "issuedAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_receipts_source" ON "receipts"  ("type", "sourceId") `,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_receipts_number" ON "receipts"  ("number") `);
    await queryRunner.query(
      `CREATE TABLE "receipt_counters" ("series" character varying(4) NOT NULL, "year" smallint NOT NULL, "last" integer NOT NULL, CONSTRAINT "PK_7d3cf53cabf823f3bb111956995" PRIMARY KEY ("series", "year"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_refund_parts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "refundId" uuid NOT NULL, "transactionId" uuid NOT NULL, "amount" integer NOT NULL, "status" character varying(20) NOT NULL, "provider" character varying(20) NOT NULL, "providerReference" character varying(100), "failureReason" character varying(100), "submittedAt" TIMESTAMP WITH TIME ZONE, "completedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_payment_refund_parts_amount" CHECK ("amount" > 0), CONSTRAINT "PK_4641420db732444239254e5aa7d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_50a248b1c12667c2f1ae801371" ON "payment_refund_parts"  ("transactionId", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_299c033c4f2f2f060a4db059fb" ON "payment_refund_parts"  ("refundId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payment_refund_parts_provider_reference" ON "payment_refund_parts"  ("provider", "providerReference") WHERE "providerReference" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_webhook_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "provider" character varying(20) NOT NULL, "eventId" character varying(120) NOT NULL, "operation" character varying(20) NOT NULL, "providerReference" character varying(100) NOT NULL, "processedAt" TIMESTAMP WITH TIME ZONE, "result" character varying(40), "receivedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_750875e71d97974be92cee813ba" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payment_webhook_events_event" ON "payment_webhook_events"  ("provider", "eventId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "ledger_entries" ADD CONSTRAINT "FK_5818660c0e997ca5507a6d1317c" FOREIGN KEY ("postingId") REFERENCES "ledger_postings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_refunds" ADD CONSTRAINT "FK_3a04e6c6e16e2e3722c971945b8" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_transactions" ADD CONSTRAINT "FK_d3621540be4bed2af9119106971" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payout_accounts" ADD CONSTRAINT "FK_b97b4bbd2bb3fc95271101cef01" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payouts" ADD CONSTRAINT "FK_48c6ce47244916e650f45561006" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_refund_parts" ADD CONSTRAINT "FK_299c033c4f2f2f060a4db059fb8" FOREIGN KEY ("refundId") REFERENCES "payment_refunds"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_refund_parts" ADD CONSTRAINT "FK_f951418cf2d18c18d45ba061999" FOREIGN KEY ("transactionId") REFERENCES "payment_transactions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    // Journal comptable et justificatifs en ajout seul (MFC-06F « journal infalsifiable », MFC-06G §6).
    await queryRunner.query(
      `CREATE FUNCTION payments_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION '% est en ajout seul', TG_TABLE_NAME; END; $$ LANGUAGE plpgsql`,
    );
    for (const table of APPEND_ONLY_TABLES) {
      await queryRunner.query(
        `CREATE TRIGGER ${table}_append_only BEFORE UPDATE OR DELETE ON "${table}" FOR EACH ROW EXECUTE FUNCTION payments_append_only()`,
      );
    }
    // Partie double : chaque écriture est équilibrée, vérifié au COMMIT.
    await queryRunner.query(
      `CREATE FUNCTION ledger_posting_balanced() RETURNS trigger AS $$ BEGIN IF (SELECT COALESCE(SUM(amount), 0) FROM ledger_entries WHERE "postingId" = NEW."postingId") <> 0 THEN RAISE EXCEPTION 'écriture % déséquilibrée', NEW."postingId"; END IF; RETURN NULL; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE CONSTRAINT TRIGGER ledger_entries_balanced AFTER INSERT ON "ledger_entries" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ledger_posting_balanced()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER ledger_entries_balanced ON "ledger_entries"`);
    await queryRunner.query(`DROP FUNCTION ledger_posting_balanced`);
    for (const table of APPEND_ONLY_TABLES) {
      await queryRunner.query(`DROP TRIGGER ${table}_append_only ON "${table}"`);
    }
    await queryRunner.query(`DROP FUNCTION payments_append_only`);
    await queryRunner.query(
      `ALTER TABLE "payment_refund_parts" DROP CONSTRAINT "FK_f951418cf2d18c18d45ba061999"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_refund_parts" DROP CONSTRAINT "FK_299c033c4f2f2f060a4db059fb8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payouts" DROP CONSTRAINT "FK_48c6ce47244916e650f45561006"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payout_accounts" DROP CONSTRAINT "FK_b97b4bbd2bb3fc95271101cef01"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_transactions" DROP CONSTRAINT "FK_d3621540be4bed2af9119106971"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_refunds" DROP CONSTRAINT "FK_3a04e6c6e16e2e3722c971945b8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ledger_entries" DROP CONSTRAINT "FK_5818660c0e997ca5507a6d1317c"`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_payment_webhook_events_event"`);
    await queryRunner.query(`DROP TABLE "payment_webhook_events"`);
    await queryRunner.query(`DROP INDEX "public"."uq_payment_refund_parts_provider_reference"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_299c033c4f2f2f060a4db059fb"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_50a248b1c12667c2f1ae801371"`);
    await queryRunner.query(`DROP TABLE "payment_refund_parts"`);
    await queryRunner.query(`DROP TABLE "receipt_counters"`);
    await queryRunner.query(`DROP INDEX "public"."uq_receipts_number"`);
    await queryRunner.query(`DROP INDEX "public"."uq_receipts_source"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b3dab90d8fbb215e7c5d40d6c1"`);
    await queryRunner.query(`DROP TABLE "receipts"`);
    await queryRunner.query(`DROP INDEX "public"."uq_payouts_open_owner"`);
    await queryRunner.query(`DROP INDEX "public"."uq_payouts_provider_reference"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f9d78dc733e135686ebdecccc9"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_3f32ee6d2385d9a8bc0cc92af5"`);
    await queryRunner.query(`DROP TABLE "payouts"`);
    await queryRunner.query(`DROP TABLE "payout_holds"`);
    await queryRunner.query(`DROP TABLE "payout_accounts"`);
    await queryRunner.query(`DROP INDEX "public"."uq_payment_transactions_booking_payment"`);
    await queryRunner.query(`DROP INDEX "public"."uq_payment_transactions_provider_reference"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a88a76363b218bf9d67b2b0023"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_841b32f62fdb766da074f3f7fd"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d9abcf70e69a62097bc3acd166"`);
    await queryRunner.query(`DROP TABLE "payment_transactions"`);
    await queryRunner.query(`DROP INDEX "public"."uq_payment_refunds_booking_payment"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d082e6c2b6857768c45426ec22"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_74b26775faa1af2c4e797d7127"`);
    await queryRunner.query(`DROP TABLE "payment_refunds"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_dcd7b62a013a10ac1d997303f1"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_ba9bd6bb7bb70e02b57289729e"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_5818660c0e997ca5507a6d1317"`);
    await queryRunner.query(`DROP TABLE "ledger_entries"`);
    await queryRunner.query(`DROP INDEX "public"."uq_ledger_postings_key"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7d708395fc984555db4be1b57e"`);
    await queryRunner.query(`DROP TABLE "ledger_postings"`);
  }
}
