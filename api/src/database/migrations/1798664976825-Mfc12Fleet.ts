import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc12Fleet1798664976825 implements MigrationInterface {
  name = 'Mfc12Fleet1798664976825';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "vehicle_promo_codes" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "vehicleId" uuid, "code" character varying(20) NOT NULL, "discountPercent" smallint NOT NULL, "startDate" date NOT NULL, "endDate" date NOT NULL, "maxUses" integer, "disabledAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_aed41d95f562f978b01c188ec7a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_vehicle_promo_codes_owner_code" ON "vehicle_promo_codes"  ("ownerId", "code") `,
    );
    await queryRunner.query(
      `CREATE TABLE "vehicle_service_plans" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "vehicleId" uuid NOT NULL, "label" character varying(80) NOT NULL, "everyMonths" smallint, "everyKm" integer, "lastDoneOn" date NOT NULL, "lastDoneKm" integer, "remindedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_24df2a998891f0a6d989f7c4e14" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_16cf853a809d39928b2f7b7dc8" ON "vehicle_service_plans"  ("vehicleId") `,
    );
    await queryRunner.query(`ALTER TABLE "vehicles" ADD "weekendPrice" integer`);
    await queryRunner.query(`ALTER TABLE "vehicles" ADD "automaticDiscounts" jsonb`);
    await queryRunner.query(
      `ALTER TABLE "vehicles" ADD "minNoticeHours" smallint NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(`ALTER TABLE "vehicles" ADD "calendarToken" character varying(64)`);
    await queryRunner.query(`ALTER TABLE "vehicle_blocks" ADD "seriesId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "vehicle_blocks" ADD "source" character varying(10) NOT NULL DEFAULT 'MANUAL'`,
    );
    await queryRunner.query(`ALTER TABLE "vehicle_maintenances" ADD "cost" integer`);
    await queryRunner.query(
      `ALTER TABLE "vehicle_maintenances" ADD "provider" character varying(120)`,
    );
    await queryRunner.query(`ALTER TABLE "vehicle_maintenances" ADD "mileageKm" integer`);
    await queryRunner.query(
      `ALTER TABLE "vehicle_maintenances" ADD "invoiceKey" character varying(120)`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_maintenances" ADD "invoiceMime" character varying(30)`,
    );
    await queryRunner.query(`ALTER TABLE "bookings" ADD "promoCodeId" uuid`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_vehicles_calendar_token" ON "vehicles"  ("calendarToken") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_33c639a21078d00bca76b3da04" ON "vehicle_blocks"  ("seriesId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_promo_codes" ADD CONSTRAINT "FK_bd8c4e9f3d5b9e6687a7aba8866" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_promo_codes" ADD CONSTRAINT "FK_80026ba8f34d1dbe0ee48ebce45" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_service_plans" ADD CONSTRAINT "FK_16cf853a809d39928b2f7b7dc88" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "vehicle_service_plans" DROP CONSTRAINT "FK_16cf853a809d39928b2f7b7dc88"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_promo_codes" DROP CONSTRAINT "FK_80026ba8f34d1dbe0ee48ebce45"`,
    );
    await queryRunner.query(
      `ALTER TABLE "vehicle_promo_codes" DROP CONSTRAINT "FK_bd8c4e9f3d5b9e6687a7aba8866"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_33c639a21078d00bca76b3da04"`);
    await queryRunner.query(`DROP INDEX "public"."uq_vehicles_calendar_token"`);
    await queryRunner.query(`ALTER TABLE "bookings" DROP COLUMN "promoCodeId"`);
    await queryRunner.query(`ALTER TABLE "vehicle_maintenances" DROP COLUMN "invoiceMime"`);
    await queryRunner.query(`ALTER TABLE "vehicle_maintenances" DROP COLUMN "invoiceKey"`);
    await queryRunner.query(`ALTER TABLE "vehicle_maintenances" DROP COLUMN "mileageKm"`);
    await queryRunner.query(`ALTER TABLE "vehicle_maintenances" DROP COLUMN "provider"`);
    await queryRunner.query(`ALTER TABLE "vehicle_maintenances" DROP COLUMN "cost"`);
    await queryRunner.query(`ALTER TABLE "vehicle_blocks" DROP COLUMN "source"`);
    await queryRunner.query(`ALTER TABLE "vehicle_blocks" DROP COLUMN "seriesId"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "calendarToken"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "minNoticeHours"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "automaticDiscounts"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "weekendPrice"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_16cf853a809d39928b2f7b7dc8"`);
    await queryRunner.query(`DROP TABLE "vehicle_service_plans"`);
    await queryRunner.query(`DROP INDEX "public"."uq_vehicle_promo_codes_owner_code"`);
    await queryRunner.query(`DROP TABLE "vehicle_promo_codes"`);
  }
}
