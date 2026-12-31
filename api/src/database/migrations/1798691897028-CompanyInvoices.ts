import { MigrationInterface, QueryRunner } from 'typeorm';

export class CompanyInvoices1798691897028 implements MigrationInterface {
  name = 'CompanyInvoices1798691897028';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "company_invoices" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "companyId" uuid NOT NULL, "number" character varying(30) NOT NULL, "amount" integer NOT NULL, "lines" jsonb NOT NULL, "issuedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "dueAt" TIMESTAMP WITH TIME ZONE NOT NULL, "overdueNotifiedAt" TIMESTAMP WITH TIME ZONE, "paidAt" TIMESTAMP WITH TIME ZONE, "paymentReference" character varying(100), "paidBy" uuid, CONSTRAINT "PK_4b528d88869c6433b5884f947bf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_6402137f7c6bb01088c8fe3bd8" ON "company_invoices"  ("number") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f38b541e8d0b96f053957f1108" ON "company_invoices"  ("companyId", "issuedAt") `,
    );
    await queryRunner.query(`ALTER TABLE "companies" ADD "creditLimit" integer`);
    await queryRunner.query(`ALTER TABLE "companies" ADD "paymentTermDays" smallint`);
    await queryRunner.query(
      `ALTER TABLE "company_invoices" ADD CONSTRAINT "FK_08db8a260dca0d40393f3eef4b9" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "company_invoices" DROP CONSTRAINT "FK_08db8a260dca0d40393f3eef4b9"`,
    );
    await queryRunner.query(`ALTER TABLE "companies" DROP COLUMN "paymentTermDays"`);
    await queryRunner.query(`ALTER TABLE "companies" DROP COLUMN "creditLimit"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f38b541e8d0b96f053957f1108"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_6402137f7c6bb01088c8fe3bd8"`);
    await queryRunner.query(`DROP TABLE "company_invoices"`);
  }
}
