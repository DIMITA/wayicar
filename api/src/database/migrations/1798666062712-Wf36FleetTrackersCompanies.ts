import { MigrationInterface, QueryRunner } from 'typeorm';

export class Wf36FleetTrackersCompanies1798666062712 implements MigrationInterface {
  name = 'Wf36FleetTrackersCompanies1798666062712';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "vehicle_trackers" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "status" character varying(10) NOT NULL, "deviceId" character varying(60), "ownerConsentAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "removedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_038a9cd868b518765ec1d977357" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_vehicle_trackers_live" ON "vehicle_trackers"  ("vehicleId") WHERE status <> 'REMOVED'`,
    );
    await queryRunner.query(
      `CREATE TABLE "tracker_accesses" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "bookingId" uuid, "actorId" uuid NOT NULL, "staff" boolean NOT NULL, "purpose" character varying(20) NOT NULL, "reason" character varying(255), "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_75b49cea6c018416017426c904e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_17b92148976aa2c5047a4e867d" ON "tracker_accesses"  ("bookingId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e601b6531549f3d23067925c70" ON "tracker_accesses"  ("vehicleId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "companies" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(120) NOT NULL, "registrationNumber" character varying(40) NOT NULL, "taxNumber" character varying(40), "address" character varying(255) NOT NULL, "billingEmail" character varying(254) NOT NULL, "status" character varying(10) NOT NULL, "decisionReason" character varying(500), "policy" jsonb NOT NULL, "createdBy" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d4bc3e82a314fa9e29f652c2c22" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_companies_registration_live" ON "companies"  ("registrationNumber") WHERE status <> 'REJECTED'`,
    );
    await queryRunner.query(
      `CREATE TABLE "company_members" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "companyId" uuid NOT NULL, "phone" character varying(20) NOT NULL, "userId" uuid, "role" character varying(10) NOT NULL, "monthlyBudget" integer, "status" character varying(10) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_b159163d9222448886158bc5385" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d6b113a0b831fb2eddb6a5b1f0" ON "company_members"  ("userId", "status") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_company_members_live" ON "company_members"  ("companyId", "phone") WHERE status IN ('INVITED', 'ACTIVE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "company_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "companyId" uuid NOT NULL, "actorId" uuid NOT NULL, "type" character varying(30) NOT NULL, "details" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_45ba3afc93217f2b839b8fdcdc8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_eb172e6b5e7e38e465699b69c1" ON "company_events"  ("companyId", "occurredAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "fleet_members" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "phone" character varying(20) NOT NULL, "userId" uuid, "permissions" jsonb NOT NULL, "status" character varying(10) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "answeredAt" TIMESTAMP WITH TIME ZONE, "removedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_997d7181651683618dfc4dffd51" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7868eb4ed4f9fb3e0879048dfc" ON "fleet_members"  ("userId", "status") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_fleet_members_live" ON "fleet_members"  ("ownerId", "phone") WHERE status IN ('INVITED', 'ACTIVE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "fleet_actions" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "actorId" uuid NOT NULL, "permission" character varying(20) NOT NULL, "method" character varying(10) NOT NULL, "path" character varying(255) NOT NULL, "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a3286b1e47e90571c78571c69e4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cb319cfa3af27a9b6c9ad9d7f9" ON "fleet_actions"  ("ownerId", "occurredAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicles" ADD "trackerActive" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(`ALTER TABLE "bookings" ADD "companyId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD "trackerConsentAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c03bf1d4e751064331c41db5d6" ON "bookings"  ("companyId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_trackers" ADD CONSTRAINT "FK_12e359af9fdaa01b73db01c937f" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "company_members" ADD CONSTRAINT "FK_ee30e433648d2a45dfd38cfb366" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "company_members" ADD CONSTRAINT "FK_b90cba2c7d2186fa520ee5e39a9" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "fleet_members" ADD CONSTRAINT "FK_1307d9f620e5921cf13f28c508b" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "fleet_members" ADD CONSTRAINT "FK_0bc753edc19aab517a88c796441" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Journal inviolable : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION fleet_actions_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'fleet_actions est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER fleet_actions_append_only BEFORE UPDATE OR DELETE ON "fleet_actions" FOR EACH ROW EXECUTE FUNCTION fleet_actions_append_only()`,
    );

    // Journal inviolable : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION tracker_accesses_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'tracker_accesses est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER tracker_accesses_append_only BEFORE UPDATE OR DELETE ON "tracker_accesses" FOR EACH ROW EXECUTE FUNCTION tracker_accesses_append_only()`,
    );

    // Journal inviolable : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION company_events_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'company_events est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER company_events_append_only BEFORE UPDATE OR DELETE ON "company_events" FOR EACH ROW EXECUTE FUNCTION company_events_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "fleet_members" DROP CONSTRAINT "FK_0bc753edc19aab517a88c796441"`,
    );
    await queryRunner.query(
      `ALTER TABLE "fleet_members" DROP CONSTRAINT "FK_1307d9f620e5921cf13f28c508b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "company_members" DROP CONSTRAINT "FK_b90cba2c7d2186fa520ee5e39a9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "company_members" DROP CONSTRAINT "FK_ee30e433648d2a45dfd38cfb366"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_trackers" DROP CONSTRAINT "FK_12e359af9fdaa01b73db01c937f"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_c03bf1d4e751064331c41db5d6"`);
    await queryRunner.query(`ALTER TABLE "bookings" DROP COLUMN "trackerConsentAt"`);
    await queryRunner.query(`ALTER TABLE "bookings" DROP COLUMN "companyId"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "trackerActive"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_cb319cfa3af27a9b6c9ad9d7f9"`);
    await queryRunner.query(`DROP TABLE "fleet_actions"`);
    await queryRunner.query(`DROP INDEX "public"."uq_fleet_members_live"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_7868eb4ed4f9fb3e0879048dfc"`);
    await queryRunner.query(`DROP TABLE "fleet_members"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_eb172e6b5e7e38e465699b69c1"`);
    await queryRunner.query(`DROP TABLE "company_events"`);
    await queryRunner.query(`DROP INDEX "public"."uq_company_members_live"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d6b113a0b831fb2eddb6a5b1f0"`);
    await queryRunner.query(`DROP TABLE "company_members"`);
    await queryRunner.query(`DROP INDEX "public"."uq_companies_registration_live"`);
    await queryRunner.query(`DROP TABLE "companies"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_e601b6531549f3d23067925c70"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_17b92148976aa2c5047a4e867d"`);
    await queryRunner.query(`DROP TABLE "tracker_accesses"`);
    await queryRunner.query(`DROP INDEX "public"."uq_vehicle_trackers_live"`);
    await queryRunner.query(`DROP TABLE "vehicle_trackers"`);
    await queryRunner.query(`DROP FUNCTION fleet_actions_append_only()`);
    await queryRunner.query(`DROP FUNCTION tracker_accesses_append_only()`);
    await queryRunner.query(`DROP FUNCTION company_events_append_only()`);
  }
}
