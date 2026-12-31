import { MigrationInterface, QueryRunner } from 'typeorm';

export class DataRetention1798693241482 implements MigrationInterface {
  name = 'DataRetention1798693241482';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "retention_runs" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ranAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "messages" integer NOT NULL DEFAULT '0', "inspections" integer NOT NULL DEFAULT '0', "reviews" integer NOT NULL DEFAULT '0', "identities" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_80f0aec401112f8d4bad156a908" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`ALTER TABLE "inspections" ADD "purgedAt" TIMESTAMP WITH TIME ZONE`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "inspections" DROP COLUMN "purgedAt"`);
    await queryRunner.query(`DROP TABLE "retention_runs"`);
  }
}
