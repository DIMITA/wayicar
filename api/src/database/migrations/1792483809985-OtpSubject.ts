import { MigrationInterface, QueryRunner } from 'typeorm';

export class OtpSubject1792483809985 implements MigrationInterface {
  name = 'OtpSubject1792483809985';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "otp_codes" ADD "subject" character varying(64)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "otp_codes" DROP COLUMN "subject"`);
  }
}
