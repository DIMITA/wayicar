import { MigrationInterface, QueryRunner } from 'typeorm';

export class Mfc04Search1792453890369 implements MigrationInterface {
  name = 'Mfc04Search1792453890369';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "search_history" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "fingerprint" character(64) NOT NULL, "criteria" jsonb NOT NULL, "searchedAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_cb93c8f85dbdca85943ca494812" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_022a5291e1446fcdbbb7baf550" ON "search_history"  ("userId", "searchedAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_07b6066de17d48502c9a304934" ON "search_history"  ("userId", "fingerprint") `,
    );
    await queryRunner.query(
      `CREATE TABLE "favorites" ("userId" uuid NOT NULL, "vehicleId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_74b18bd555d8c3489e676aadd7c" PRIMARY KEY ("userId", "vehicleId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d0855caa728e0f7ca601462d71" ON "favorites"  ("vehicleId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "saved_searches" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "name" character varying(60) NOT NULL, "criteria" jsonb NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d9a53c71ccc5cf66dcdc5b33dfe" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8a5457fe53fb9f8a3467fe8f81" ON "saved_searches"  ("userId", "createdAt") `,
    );
    await queryRunner.query(`ALTER TABLE "vehicles" ADD "ratingAverage" numeric(3,2)`);
    await queryRunner.query(
      `ALTER TABLE "vehicles" ADD "ratingCount" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_01c26afbf72eab25952e7f0c98" ON "vehicles"  ("status", "publishedAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2a232c0fcbf9d1c2b7034286ac" ON "vehicles"  ("status", "dailyPrice") `,
    );
    // Écrits à la main (synchronize: false dans l'entité) : TypeORM ne génère ni index d'expression ni GIN.
    await queryRunner.query(
      `CREATE INDEX "idx_vehicles_city_published" ON "vehicles" (lower("city")) WHERE status = 'PUBLISHED'`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_vehicles_equipment" ON "vehicles" USING gin ("equipment")`,
    );
    await queryRunner.query(
      `ALTER TABLE "search_history" ADD CONSTRAINT "FK_11fdc5f9da08d75bbab5296bcd5" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" ADD CONSTRAINT "FK_e747534006c6e3c2f09939da60f" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" ADD CONSTRAINT "FK_d0855caa728e0f7ca601462d715" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "saved_searches" ADD CONSTRAINT "FK_507a6228007bed5e89b3a291574" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "saved_searches" DROP CONSTRAINT "FK_507a6228007bed5e89b3a291574"`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" DROP CONSTRAINT "FK_d0855caa728e0f7ca601462d715"`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" DROP CONSTRAINT "FK_e747534006c6e3c2f09939da60f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "search_history" DROP CONSTRAINT "FK_11fdc5f9da08d75bbab5296bcd5"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_vehicles_equipment"`);
    await queryRunner.query(`DROP INDEX "public"."idx_vehicles_city_published"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_2a232c0fcbf9d1c2b7034286ac"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_01c26afbf72eab25952e7f0c98"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "ratingCount"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "ratingAverage"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8a5457fe53fb9f8a3467fe8f81"`);
    await queryRunner.query(`DROP TABLE "saved_searches"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d0855caa728e0f7ca601462d71"`);
    await queryRunner.query(`DROP TABLE "favorites"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_07b6066de17d48502c9a304934"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_022a5291e1446fcdbbb7baf550"`);
    await queryRunner.query(`DROP TABLE "search_history"`);
  }
}
