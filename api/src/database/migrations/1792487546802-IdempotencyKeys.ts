import { MigrationInterface, QueryRunner } from 'typeorm';

export class IdempotencyKeys1792487546802 implements MigrationInterface {
  name = 'IdempotencyKeys1792487546802';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "idempotency_keys" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "route" character varying(200) NOT NULL, "key" character varying(100) NOT NULL, "requestHash" character(64) NOT NULL, "status" character varying(12) NOT NULL, "responseStatus" smallint, "responseBody" jsonb, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_8ad20779ad0411107a56e53d0f6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_69cdd42dc83e6208402de6acef" ON "idempotency_keys"  ("expiresAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_idempotency_keys_scope" ON "idempotency_keys"  ("userId", "route", "key") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_idempotency_keys_scope"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_69cdd42dc83e6208402de6acef"`);
    await queryRunner.query(`DROP TABLE "idempotency_keys"`);
  }
}
