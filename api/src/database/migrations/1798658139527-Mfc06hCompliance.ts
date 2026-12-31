import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc06hCompliance1798658139527 implements MigrationInterface {
  name = 'Mfc06hCompliance1798658139527';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "compliance_alerts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "status" character varying(20) NOT NULL, "level" character varying(20) NOT NULL, "score" integer NOT NULL, "signals" jsonb NOT NULL, "operation" character varying(30) NOT NULL, "blockedAmount" integer NOT NULL DEFAULT '0', "assignedTo" uuid, "decision" character varying(20), "closedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f1599228ad4c6dcc300efd16b9f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1adcb6c3fee4dbdf7aed6da9d0" ON "compliance_alerts"  ("status", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_compliance_alerts_open" ON "compliance_alerts"  ("userId") WHERE "status" <> 'CLOSED'`,
    );
    await queryRunner.query(
      `CREATE TABLE "compliance_alert_events" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "alertId" uuid NOT NULL, "actorId" uuid, "action" character varying(30) NOT NULL, "note" character varying(1000), "details" jsonb NOT NULL DEFAULT '{}', "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_5b00d419706bb117e409473208f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b31a17120336c158fc06f55c1e" ON "compliance_alert_events"  ("alertId", "occurredAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "compliance_alerts" ADD CONSTRAINT "FK_75fab034717fb907945df21102b" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    // Journal inviolable : ajouté à la main, TypeORM ne génère pas de trigger.
    await queryRunner.query(
      `CREATE FUNCTION compliance_alert_events_append_only() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'compliance_alert_events est en ajout seul'; END; $$ LANGUAGE plpgsql`,
    );
    await queryRunner.query(
      `CREATE TRIGGER compliance_alert_events_append_only BEFORE UPDATE OR DELETE ON "compliance_alert_events" FOR EACH ROW EXECUTE FUNCTION compliance_alert_events_append_only()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "compliance_alerts" DROP CONSTRAINT "FK_75fab034717fb907945df21102b"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_b31a17120336c158fc06f55c1e"`);
    await queryRunner.query(`DROP TABLE "compliance_alert_events"`);
    await queryRunner.query(`DROP INDEX "public"."uq_compliance_alerts_open"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_1adcb6c3fee4dbdf7aed6da9d0"`);
    await queryRunner.query(`DROP TABLE "compliance_alerts"`);
    await queryRunner.query(`DROP FUNCTION compliance_alert_events_append_only()`);
  }
}
