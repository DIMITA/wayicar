import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc141516Platform1798667640605 implements MigrationInterface {
  name = 'Mfc141516Platform1798667640605';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "scheduled_settings" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "key" character varying(80) NOT NULL, "value" jsonb NOT NULL, "applyAt" TIMESTAMP WITH TIME ZONE NOT NULL, "status" character varying(10) NOT NULL, "actorId" uuid NOT NULL, "cancelledBy" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f798dfd5dff80bb9b24c4ee33e2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_19ff726b0ae07e3067a62d9b27" ON "scheduled_settings"  ("status", "applyAt") `,
    );
    await queryRunner.query(
      `CREATE TABLE "platform_report_schedules" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "report" character varying(20) NOT NULL, "format" character varying(5) NOT NULL, "frequency" character varying(10) NOT NULL, "nextRunOn" date NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_6a4a5b2e590ac089af45a5436e9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1b2ea159f17e81efbea6e8f7cf" ON "platform_report_schedules"  ("nextRunOn") `,
    );
    await queryRunner.query(
      `CREATE TABLE "recommendation_dismissals" ("userId" uuid NOT NULL, "vehicleId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_14c4445accc20bf707065599848" PRIMARY KEY ("userId", "vehicleId"))`,
    );
    // Conversion sur place : TypeORM proposait de supprimer la colonne, donc l'historique.
    await queryRunner.query(
      `ALTER TABLE "setting_changes" ALTER COLUMN "from" TYPE jsonb USING to_jsonb("from")`,
    );
    await queryRunner.query(
      `ALTER TABLE "setting_changes" ALTER COLUMN "to" TYPE jsonb USING to_jsonb("to")`,
    );
    await queryRunner.query(
      `ALTER TABLE "recommendation_dismissals" ADD CONSTRAINT "FK_2675281c4a4e36f69c7a07bff7d" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recommendation_dismissals" ADD CONSTRAINT "FK_4a7eb2a59a522af388ff81c632c" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recommendation_dismissals" DROP CONSTRAINT "FK_4a7eb2a59a522af388ff81c632c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recommendation_dismissals" DROP CONSTRAINT "FK_2675281c4a4e36f69c7a07bff7d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "setting_changes" ALTER COLUMN "to" TYPE integer USING ("to" #>> '{}')::integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "setting_changes" ALTER COLUMN "from" TYPE integer USING ("from" #>> '{}')::integer`,
    );
    await queryRunner.query(`DROP TABLE "recommendation_dismissals"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_1b2ea159f17e81efbea6e8f7cf"`);
    await queryRunner.query(`DROP TABLE "platform_report_schedules"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_19ff726b0ae07e3067a62d9b27"`);
    await queryRunner.query(`DROP TABLE "scheduled_settings"`);
  }
}
