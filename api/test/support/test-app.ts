import './env';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { Clock } from '../../src/common/clock/clock';
import { MessageSender } from '../../src/messaging/message-sender';
import { BookingScheduler } from '../../src/modules/bookings/ports/booking-scheduler';
import { FakeClock } from './clock';
import { RecordingMessageSender } from './recording-message-sender';
import { RecordingScheduler } from './recording-scheduler';

export interface TestContext {
  app: NestExpressApplication;
  http: () => ReturnType<typeof request>;
  messages: RecordingMessageSender;
  dataSource: DataSource;
  clock: FakeClock;
  scheduler: RecordingScheduler;
}

/**
 * `customize` remplace des providers, par exemple un port vers un module pas encore livré.
 * Par défaut : horloge pilotable et tâches différées enregistrées, sans Redis.
 */
export async function createTestApp(
  customize: (builder: TestingModuleBuilder) => TestingModuleBuilder = (builder) => builder,
): Promise<TestContext> {
  const messages = new RecordingMessageSender();
  const clock = new FakeClock();
  const scheduler = new RecordingScheduler();
  const moduleRef = await customize(
    Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MessageSender)
      .useValue(messages)
      .overrideProvider(Clock)
      .useValue(clock)
      .overrideProvider(BookingScheduler)
      .useValue(scheduler),
  ).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  return {
    app,
    messages,
    clock,
    scheduler,
    dataSource: app.get(DataSource),
    http: () => request(app.getHttpServer()),
  };
}

/**
 * Vide les tables entre deux tests, sans triggers ni contraintes (session_replication_role) :
 * sur des tables presque vides, TRUNCATE recrée chaque fichier et coûte plus d'une seconde par
 * test. Les journaux en ajout seul refusent la suppression : leurs triggers sont ignorés ici.
 */
export async function resetDatabase(dataSource: DataSource): Promise<void> {
  const tables = dataSource.entityMetadatas.map((meta) => meta.tableName);
  await dataSource.transaction(async (manager) => {
    await manager.query(`SET LOCAL session_replication_role = replica`);
    for (const table of tables) await manager.query(`DELETE FROM "${table}"`);
  });
}
