import { MigrationInterface, QueryRunner } from 'typeorm';

export class Phase2DeliveryHalfDay1798658657740 implements MigrationInterface {
  name = 'Phase2DeliveryHalfDay1798658657740';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "vehicles" ADD "halfDayPrice" integer`);
    await queryRunner.query(`ALTER TABLE "vehicles" ADD "delivery" jsonb`);
    await queryRunner.query(`ALTER TABLE "bookings" ADD "delivery" jsonb`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "bookings" DROP COLUMN "delivery"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "delivery"`);
    await queryRunner.query(`ALTER TABLE "vehicles" DROP COLUMN "halfDayPrice"`);
  }
}
