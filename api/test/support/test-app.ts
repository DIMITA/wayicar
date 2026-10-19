import './env';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { MessageSender } from '../../src/messaging/message-sender';
import { RecordingMessageSender } from './recording-message-sender';

export interface TestContext {
  app: NestExpressApplication;
  http: () => ReturnType<typeof request>;
  messages: RecordingMessageSender;
  dataSource: DataSource;
}

/** `customize` remplace des providers, par exemple un port vers un module pas encore livré. */
export async function createTestApp(
  customize: (builder: TestingModuleBuilder) => TestingModuleBuilder = (builder) => builder,
): Promise<TestContext> {
  const messages = new RecordingMessageSender();
  const moduleRef = await customize(
    Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MessageSender)
      .useValue(messages),
  ).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  return {
    app,
    messages,
    dataSource: app.get(DataSource),
    http: () => request(app.getHttpServer()),
  };
}

export async function resetDatabase(dataSource: DataSource): Promise<void> {
  const tables = dataSource.entityMetadatas.map((meta) => `"${meta.tableName}"`).join(', ');
  await dataSource.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}
