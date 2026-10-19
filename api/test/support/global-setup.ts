import './env';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../../src/database/data-source-options';

export default async function globalSetup(): Promise<void> {
  const dataSource = new DataSource(buildDataSourceOptions(process.env.DATABASE_URL!));
  await dataSource.initialize();
  await dataSource.runMigrations();
  await dataSource.destroy();
}
