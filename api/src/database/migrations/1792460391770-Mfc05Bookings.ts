import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc05Bookings1792460391770 implements MigrationInterface {
  name = 'Mfc05Bookings1792460391770';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Contrainte d'exclusion (BR-03) : l'égalité sur un uuid dans un index GiST exige btree_gist.
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);
    await queryRunner.query(
      `CREATE TABLE "bookings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "reference" character varying(12) NOT NULL, "vehicleId" uuid NOT NULL, "renterId" uuid NOT NULL, "ownerId" uuid NOT NULL, "status" character varying(20) NOT NULL, "startAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endAt" TIMESTAMP WITH TIME ZONE NOT NULL, "instantBooking" boolean NOT NULL, "options" character varying(40) array NOT NULL DEFAULT '{}', "renterMessage" text, "ownerMessage" text, "currency" character(3) NOT NULL DEFAULT 'XOF', "rentalAmount" integer NOT NULL, "optionsAmount" integer NOT NULL, "subtotal" integer NOT NULL, "renterServiceFeePercent" smallint NOT NULL, "serviceFeeAmount" integer NOT NULL, "depositAmount" integer NOT NULL, "totalAmount" integer NOT NULL, "commissionPercent" smallint NOT NULL, "commissionAmount" integer NOT NULL, "ownerPayoutAmount" integer NOT NULL, "quote" jsonb NOT NULL, "cancellationPolicy" character varying(20) NOT NULL, "cancellationTiers" jsonb NOT NULL, "renterTermsAcceptedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "responseDeadline" TIMESTAMP WITH TIME ZONE, "paymentDeadline" TIMESTAMP WITH TIME ZONE, "acceptedAt" TIMESTAMP WITH TIME ZONE, "refusedAt" TIMESTAMP WITH TIME ZONE, "refusalReason" character varying(40), "confirmedAt" TIMESTAMP WITH TIME ZONE, "expiredAt" TIMESTAMP WITH TIME ZONE, "cancelledAt" TIMESTAMP WITH TIME ZONE, "cancelledBy" character varying(10), "cancellationReason" character varying(40), "cancellationOutcome" jsonb, "checkIn" jsonb, "checkOut" jsonb, "checkedInAt" TIMESTAMP WITH TIME ZONE, "checkedOutAt" TIMESTAMP WITH TIME ZONE, "depositStatus" character varying(30), "depositRetainedAmount" integer, "disputeOpenedAt" TIMESTAMP WITH TIME ZONE, "disputeReason" character varying(40), "disputeResolvedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_bookings_amounts" CHECK ("subtotal" >= 0 AND "depositAmount" >= 0 AND "totalAmount" >= 0), CONSTRAINT "ck_bookings_period" CHECK ("endAt" > "startAt"), CONSTRAINT "ex_bookings_vehicle_period" EXCLUDE USING gist ("vehicleId" WITH =, tstzrange("startAt", "endAt", '[)') WITH &&) WHERE (status IN ('PENDING_OWNER', 'PENDING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS')), CONSTRAINT "PK_bee6805982cc1e248e94ce94957" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b7be33825e39ff11418844ce1c" ON "bookings"  ("status", "paymentDeadline") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2b774ac31440c29433dea6a26b" ON "bookings"  ("status", "responseDeadline") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_53469c99f2267b5dadd7072817" ON "bookings"  ("vehicleId", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_72ba9b276e5bcf490a6bb76543" ON "bookings"  ("ownerId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d59bd0e340f9809e9063bfd1d1" ON "bookings"  ("renterId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_bookings_reference" ON "bookings"  ("reference") `,
    );
    await queryRunner.query(
      `CREATE TABLE "booking_changes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingId" uuid NOT NULL, "kind" character varying(20) NOT NULL, "status" character varying(20) NOT NULL, "requestedById" uuid NOT NULL, "requestedBy" character varying(10) NOT NULL, "startAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endAt" TIMESTAMP WITH TIME ZONE NOT NULL, "options" character varying(40) array NOT NULL DEFAULT '{}', "previousStartAt" TIMESTAMP WITH TIME ZONE NOT NULL, "previousEndAt" TIMESTAMP WITH TIME ZONE NOT NULL, "previousOptions" character varying(40) array NOT NULL DEFAULT '{}', "price" jsonb NOT NULL, "quote" jsonb NOT NULL, "difference" integer NOT NULL, "chargeAmount" integer NOT NULL, "refundAmount" integer NOT NULL, "message" text, "responseDeadline" TIMESTAMP WITH TIME ZONE, "paymentDeadline" TIMESTAMP WITH TIME ZONE, "decidedAt" TIMESTAMP WITH TIME ZONE, "decidedById" uuid, "appliedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_booking_changes_period" CHECK ("endAt" > "startAt"), CONSTRAINT "PK_d2e6a6a5a14fa4f8507c7840715" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_booking_changes_open" ON "booking_changes"  ("bookingId") WHERE status IN ('PENDING_APPROVAL', 'PENDING_PAYMENT')`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_18e6754f515269dc6119d6fad6" ON "booking_changes"  ("bookingId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "booking_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "sequence" BIGSERIAL NOT NULL, "bookingId" uuid NOT NULL, "type" character varying(40) NOT NULL, "actorId" uuid, "fromStatus" character varying(20), "toStatus" character varying(20), "details" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_bb7037dff63ec344eba13da5d0b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d2ffb0030474ffc20834cd9780" ON "booking_events"  ("bookingId", "sequence") `,
    );
    await queryRunner.query(
      `CREATE TABLE "booking_payments" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingId" uuid NOT NULL, "changeId" uuid, "kind" character varying(20) NOT NULL, "status" character varying(20) NOT NULL, "amount" integer NOT NULL, "currency" character(3) NOT NULL DEFAULT 'XOF', "lines" jsonb NOT NULL DEFAULT '[]', "purpose" character varying(30) NOT NULL, "providerReference" character varying(100), "failureReason" character varying(100), "settledAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "ck_booking_payments_amount" CHECK ("amount" >= 0), CONSTRAINT "PK_4f54ffc7dfddb70234fb53a97a9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_booking_payments_pending_charge" ON "booking_payments"  ("bookingId") WHERE kind = 'CHARGE' AND status = 'PENDING'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_46105e9a0bf4224f1ddf22beb0" ON "booking_payments"  ("bookingId", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicles" ADD "depositAmount" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicles" ADD "cancellationPolicy" character varying(20)`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_30909e71d6dd969e95d995258f1" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_26c83301064cde2213d0ee56a93" FOREIGN KEY ("renterId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_85001d7223966f1b05d302d7807" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_changes" ADD CONSTRAINT "FK_75cf54822c3083b90b341aa3614" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_events" ADD CONSTRAINT "FK_d49ecfcfd991d884a03e8488e32" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    // Chronologie inviolable (MFC-05G §11) : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION booking_events_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'booking_events est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER booking_events_append_only BEFORE UPDATE OR DELETE ON "booking_events" FOR EACH ROW EXECUTE FUNCTION booking_events_append_only()`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_payments" ADD CONSTRAINT "FK_fdf05d91b1e998a6b8179f11434" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER booking_events_append_only ON "booking_events"`);
    await queryRunner.query(`DROP FUNCTION booking_events_append_only`);
    await queryRunner.query(
      `ALTER TABLE "booking_payments" DROP CONSTRAINT "FK_fdf05d91b1e998a6b8179f11434"`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_events" DROP CONSTRAINT "FK_d49ecfcfd991d884a03e8488e32"`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_changes" DROP CONSTRAINT "FK_75cf54822c3083b90b341aa3614"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_85001d7223966f1b05d302d7807"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_26c83301064cde2213d0ee56a93"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_30909e71d6dd969e95d995258f1"`,
    );
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "cancellationPolicy"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "depositAmount"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_46105e9a0bf4224f1ddf22beb0"`);
    await queryRunner.query(`DROP INDEX "public"."uq_booking_payments_pending_charge"`);
    await queryRunner.query(`DROP TABLE "booking_payments"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d2ffb0030474ffc20834cd9780"`);
    await queryRunner.query(`DROP TABLE "booking_events"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_18e6754f515269dc6119d6fad6"`);
    await queryRunner.query(`DROP INDEX "public"."uq_booking_changes_open"`);
    await queryRunner.query(`DROP TABLE "booking_changes"`);
    await queryRunner.query(`DROP INDEX "public"."uq_bookings_reference"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d59bd0e340f9809e9063bfd1d1"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_72ba9b276e5bcf490a6bb76543"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_53469c99f2267b5dadd7072817"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_2b774ac31440c29433dea6a26b"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b7be33825e39ff11418844ce1c"`);
    await queryRunner.query(`DROP TABLE "bookings"`);
  }
}
