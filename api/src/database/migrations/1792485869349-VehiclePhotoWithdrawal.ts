import { MigrationInterface, QueryRunner } from 'typeorm';

export class VehiclePhotoWithdrawal1792485869349 implements MigrationInterface {
  name = 'VehiclePhotoWithdrawal1792485869349';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "vehicle_photos" ADD "withdrawnKey" character varying(120)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "vehicle_photos" DROP COLUMN "withdrawnKey"`);
  }
}
