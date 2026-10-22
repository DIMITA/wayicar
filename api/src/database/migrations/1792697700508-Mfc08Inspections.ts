import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc08Inspections1792697700508 implements MigrationInterface {
  name = 'Mfc08Inspections1792697700508';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "inspection_damages" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "inspectionId" uuid NOT NULL, "bookingId" uuid NOT NULL, "phase" character varying(10) NOT NULL, "type" character varying(20) NOT NULL, "severity" character varying(10) NOT NULL, "zone" character varying(16) NOT NULL, "description" character varying(500) NOT NULL, "mediaIds" uuid array NOT NULL DEFAULT '{}', "status" character varying(12) NOT NULL, "declaredById" uuid NOT NULL, "declaredBy" character varying(10), "estimatedAmount" integer, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_bf3c9e410b476c5ff7787f23352" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7a964750a93c21920732c6037d" ON "inspection_damages"  ("bookingId", "phase") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_af17285c24deb57140d898cecd" ON "inspection_damages"  ("inspectionId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "inspection_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingId" uuid NOT NULL, "inspectionId" uuid, "type" character varying(24) NOT NULL, "actorId" uuid, "actorRole" character varying(10) NOT NULL, "ipMasked" character varying(64), "details" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0bc93483749b8b868d1165be4a6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fe477634b85bb28939bc1de96a" ON "inspection_events"  ("inspectionId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8081c99e686b9585f018496405" ON "inspection_events"  ("bookingId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "inspection_media" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "inspectionId" uuid NOT NULL, "bookingId" uuid NOT NULL, "zone" character varying(16) NOT NULL, "kind" character varying(8) NOT NULL, "status" character varying(12) NOT NULL, "storageKey" character varying(80) NOT NULL, "mime" character varying(20) NOT NULL, "bytes" integer NOT NULL, "width" integer, "height" integer, "sha256" character(64) NOT NULL, "capturedAt" TIMESTAMP WITH TIME ZONE, "receivedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "latitude" double precision, "longitude" double precision, "accuracyM" integer, "device" character varying(120), "comment" character varying(300), "uploadedById" uuid NOT NULL, "uploadedBy" character varying(10), "deletedAt" TIMESTAMP WITH TIME ZONE, "deletedById" uuid, "deletionReason" character varying(300), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4ca4efee6fa4d8d092178c3ea25" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_499f147ed1ee1b9f09161c1afa" ON "inspection_media"  ("inspectionId", "status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "inspection_reports" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingId" uuid NOT NULL, "status" character varying(24) NOT NULL, "items" jsonb NOT NULL, "lines" jsonb NOT NULL DEFAULT '[]', "totalAmount" integer NOT NULL DEFAULT '0', "depositAmount" integer NOT NULL DEFAULT '0', "retainedAmount" integer NOT NULL DEFAULT '0', "refundedAmount" integer NOT NULL DEFAULT '0', "outstandingAmount" integer NOT NULL DEFAULT '0', "claimStatus" character varying(20), "claimDeadline" TIMESTAMP WITH TIME ZONE, "respondedAt" TIMESTAMP WITH TIME ZONE, "respondedById" uuid, "contestReason" character varying(1000), "sha256" character(64) NOT NULL, "generatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_661242697489523769401a1c299" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_83734c3f96ca2105b4e98e51b0" ON "inspection_reports"  ("claimStatus", "claimDeadline") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_8244a83cf69d484e89c8d694ba" ON "inspection_reports"  ("bookingId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "inspections" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "bookingId" uuid NOT NULL, "phase" character varying(10) NOT NULL, "status" character varying(20) NOT NULL, "version" integer NOT NULL DEFAULT '1', "mileageKm" integer, "fuelLevel" character varying(16), "accessories" character varying(40) array NOT NULL DEFAULT '{}', "notes" jsonb NOT NULL DEFAULT '{}', "signatures" jsonb NOT NULL DEFAULT '[]', "refusal" jsonb, "openedById" uuid NOT NULL, "firstSignedAt" TIMESTAMP WITH TIME ZONE, "validatedAt" TIMESTAMP WITH TIME ZONE, "contentSha256" character(64), "archivedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a484980015782324454d8c88abe" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_331ed0b954af4c76076ae0252f" ON "inspections"  ("status", "updatedAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_6cd83461d8356e33c52433b580" ON "inspections"  ("bookingId", "phase") `,
    );
    // Journal inviolable (MFC-08 §8, MFC-08F §6) : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION inspection_events_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'inspection_events est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER inspection_events_append_only BEFORE UPDATE OR DELETE ON "inspection_events" FOR EACH ROW EXECUTE FUNCTION inspection_events_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER inspection_events_append_only ON "inspection_events"`);
    await queryRunner.query(`DROP FUNCTION inspection_events_append_only()`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6cd83461d8356e33c52433b580"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_331ed0b954af4c76076ae0252f"`);
    await queryRunner.query(`DROP TABLE "inspections"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8244a83cf69d484e89c8d694ba"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_83734c3f96ca2105b4e98e51b0"`);
    await queryRunner.query(`DROP TABLE "inspection_reports"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_499f147ed1ee1b9f09161c1afa"`);
    await queryRunner.query(`DROP TABLE "inspection_media"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8081c99e686b9585f018496405"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_fe477634b85bb28939bc1de96a"`);
    await queryRunner.query(`DROP TABLE "inspection_events"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_af17285c24deb57140d898cecd"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7a964750a93c21920732c6037d"`);
    await queryRunner.query(`DROP TABLE "inspection_damages"`);
  }
}
