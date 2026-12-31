import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc06gReceiptEvents1798657610694 implements MigrationInterface {
  name = 'Mfc06gReceiptEvents1798657610694';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "receipt_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "receiptId" uuid NOT NULL, "type" character varying(20) NOT NULL, "actorId" uuid, "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_69dac844e869833683984ad47f1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e0b84b411ea4df4409fc715234" ON "receipt_events"  ("receiptId", "type") `,
    );

    // Journal inviolable : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION receipt_events_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'receipt_events est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER receipt_events_append_only BEFORE UPDATE OR DELETE ON "receipt_events" FOR EACH ROW EXECUTE FUNCTION receipt_events_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_e0b84b411ea4df4409fc715234"`);
    await queryRunner.query(`DROP TABLE "receipt_events"`);
    await queryRunner.query(`DROP FUNCTION receipt_events_append_only()`);
  }
}
