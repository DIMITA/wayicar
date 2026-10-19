import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc03Vehicles1792450260602 implements MigrationInterface {
  name = 'Mfc03Vehicles1792450260602';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "vehicles" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "status" character varying(30) NOT NULL DEFAULT 'DRAFT', "statusReason" character varying(40), "statusMessage" text, "brand" character varying(60) NOT NULL, "model" character varying(60) NOT NULL, "version" character varying(60), "year" smallint NOT NULL, "plateNumber" character varying(20) NOT NULL, "vin" character(17), "mileageKm" integer, "energy" character varying(20), "transmission" character varying(20), "seats" smallint, "doors" smallint, "color" character varying(40), "category" character varying(30), "powerHp" smallint, "trunkLitres" smallint, "evRangeKm" smallint, "evPlugType" character varying(30), "evChargingKw" smallint, "description" text, "equipment" character varying(40) array NOT NULL DEFAULT '{}', "options" jsonb NOT NULL DEFAULT '[]', "countryCode" character(2), "city" character varying(100), "locationLabel" character varying(100), "address" character varying(255), "location" geography(Point,4326), "handoverStartTime" character varying(5), "handoverEndTime" character varying(5), "dailyPrice" integer, "weeklyDiscountPercent" smallint NOT NULL DEFAULT '0', "monthlyDiscountPercent" smallint NOT NULL DEFAULT '0', "minRentalDays" smallint NOT NULL DEFAULT '1', "maxRentalDays" smallint, "includedKmPerDay" integer, "extraKmPrice" integer, "instantBooking" boolean NOT NULL DEFAULT false, "rentalRules" text, "submittedAt" TIMESTAMP WITH TIME ZONE, "publishedAt" TIMESTAMP WITH TIME ZONE, "archivedAt" TIMESTAMP WITH TIME ZONE, "deletedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_18d8646b59304dce4af3a9e35b6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e0698e6e7b17c64b13bc2a5b80" ON "vehicles" USING gist ("location") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_abcc36da66312aa7d9ef487c28" ON "vehicles"  ("status", "submittedAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_53894ac495748786fc491afb1c" ON "vehicles"  ("ownerId", "status") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_vehicles_vin_live" ON "vehicles"  ("vin") WHERE vin IS NOT NULL AND status NOT IN ('ARCHIVED', 'DELETED')`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_vehicles_plate_live" ON "vehicles"  ("plateNumber") WHERE status NOT IN ('ARCHIVED', 'DELETED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "vehicle_blocks" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "startAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endAt" TIMESTAMP WITH TIME ZONE NOT NULL, "note" character varying(255), "createdBy" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1513d5b345b2da5622063c11446" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5e4bba0c4aa1245826d60c0129" ON "vehicle_blocks"  ("vehicleId", "startAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vehicle_documents" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "type" character varying(30) NOT NULL, "status" character varying(20) NOT NULL, "documentNumber" character varying(60), "holderName" character varying(150), "issueDate" date, "expiryDate" date, "issuingAuthority" character varying(150), "frontKey" character varying(120) NOT NULL, "frontMime" character varying(30) NOT NULL, "backKey" character varying(120), "backMime" character varying(30), "uploadedBy" uuid NOT NULL, "reviewedBy" uuid, "reviewedAt" TIMESTAMP WITH TIME ZONE, "rejectionReason" character varying(40), "reviewMessage" text, "replacementRequestedAt" TIMESTAMP WITH TIME ZONE, "expiryReminderSentAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d0cc0eb10dcf41a4f35575f5273" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_37210ad9c8d33a827d0323a428" ON "vehicle_documents"  ("status", "expiryDate") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_447973d754550e3879b1b3b763" ON "vehicle_documents"  ("vehicleId", "type", "status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vehicle_history" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "ownerId" uuid NOT NULL, "actorId" uuid, "action" character varying(40) NOT NULL, "fromStatus" character varying(30), "toStatus" character varying(30), "details" jsonb NOT NULL DEFAULT '{}', "reason" character varying(40), "comment" text, "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT clock_timestamp(), CONSTRAINT "PK_a6af096456ca2f37605e0d2d8a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b82b3d30e9d0892e72e2552081" ON "vehicle_history"  ("vehicleId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vehicle_maintenances" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "type" character varying(40) NOT NULL, "state" character varying(20) NOT NULL, "startAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endAt" TIMESTAMP WITH TIME ZONE, "description" text, "resolution" text, "createdBy" uuid NOT NULL, "resolvedAt" TIMESTAMP WITH TIME ZONE, "closedBy" uuid, "closedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_300f16840b4f0bd81303a594f79" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_6ec1bcd3aa4f45b1c20c3e9046" ON "vehicle_maintenances"  ("vehicleId", "state") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vehicle_photos" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "status" character varying(20) NOT NULL, "position" smallint NOT NULL, "angle" character varying(20), "storageKey" character varying(120) NOT NULL, "url" character varying(500) NOT NULL, "mime" character varying(30) NOT NULL, "sizeBytes" integer NOT NULL, "contentHash" character(64) NOT NULL, "rejectionReason" character varying(255), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "archivedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_d843b0de1e589ffc03049377aef" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_49d32057741249f608772c5b9a" ON "vehicle_photos"  ("contentHash") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1d4c9037a88b5c7348e8f9ebd9" ON "vehicle_photos"  ("vehicleId", "status", "position") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vehicle_price_rules" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "kind" character varying(20) NOT NULL, "label" character varying(100), "startDate" date NOT NULL, "endDate" date NOT NULL, "dailyPrice" integer, "discountPercent" smallint, "suspendedAt" TIMESTAMP WITH TIME ZONE, "suspendedBy" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_674a6132c01bec4b103c974e0aa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ee6c1182f07161f7972b5a2de1" ON "vehicle_price_rules"  ("vehicleId", "kind") `,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicles" ADD CONSTRAINT "FK_c0a0d32b2ae04801d6e5b9e5c80" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_blocks" ADD CONSTRAINT "FK_146f670d45019526d3858803246" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_documents" ADD CONSTRAINT "FK_61c94219ae61c3752cf1e6582c7" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_maintenances" ADD CONSTRAINT "FK_8bc8a2c47f79d9827d9b2371a5e" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_photos" ADD CONSTRAINT "FK_3a0d50fd2375cd8e7872fb97a96" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_price_rules" ADD CONSTRAINT "FK_4337548a1ae8e83ea85571838d2" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Historique inviolable (MFC-03I §11) : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION vehicle_history_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'vehicle_history est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER vehicle_history_append_only BEFORE UPDATE OR DELETE ON "vehicle_history" FOR EACH ROW EXECUTE FUNCTION vehicle_history_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER vehicle_history_append_only ON "vehicle_history"`);
    await queryRunner.query(`DROP FUNCTION vehicle_history_append_only()`);
    await queryRunner.query(
      `ALTER TABLE "vehicle_price_rules" DROP CONSTRAINT "FK_4337548a1ae8e83ea85571838d2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_photos" DROP CONSTRAINT "FK_3a0d50fd2375cd8e7872fb97a96"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_maintenances" DROP CONSTRAINT "FK_8bc8a2c47f79d9827d9b2371a5e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_documents" DROP CONSTRAINT "FK_61c94219ae61c3752cf1e6582c7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_blocks" DROP CONSTRAINT "FK_146f670d45019526d3858803246"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicles" DROP CONSTRAINT "FK_c0a0d32b2ae04801d6e5b9e5c80"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_ee6c1182f07161f7972b5a2de1"`);
    await queryRunner.query(`DROP TABLE "vehicle_price_rules"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_1d4c9037a88b5c7348e8f9ebd9"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_49d32057741249f608772c5b9a"`);
    await queryRunner.query(`DROP TABLE "vehicle_photos"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6ec1bcd3aa4f45b1c20c3e9046"`);
    await queryRunner.query(`DROP TABLE "vehicle_maintenances"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_b82b3d30e9d0892e72e2552081"`);
    await queryRunner.query(`DROP TABLE "vehicle_history"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_447973d754550e3879b1b3b763"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_37210ad9c8d33a827d0323a428"`);
    await queryRunner.query(`DROP TABLE "vehicle_documents"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_5e4bba0c4aa1245826d60c0129"`);
    await queryRunner.query(`DROP TABLE "vehicle_blocks"`);
    await queryRunner.query(`DROP INDEX "public"."uq_vehicles_plate_live"`);
    await queryRunner.query(`DROP INDEX "public"."uq_vehicles_vin_live"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_53894ac495748786fc491afb1c"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_abcc36da66312aa7d9ef487c28"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_e0698e6e7b17c64b13bc2a5b80"`);
    await queryRunner.query(`DROP TABLE "vehicles"`);
  }
}
