import './env';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { Clock } from '../../src/common/clock/clock';
import { MessageSender } from '../../src/messaging/message-sender';
import { PushSender } from '../../src/messaging/push-sender';
import { BookingScheduler } from '../../src/modules/bookings/ports/booking-scheduler';
import { PaymentScheduler } from '../../src/modules/payments/ports/payment-scheduler';
import { NotificationJobRunner } from '../../src/notifications/notification-jobs';
import { NotificationScheduler } from '../../src/notifications/ports/notification-scheduler';
import { FakeClock } from './clock';
import { InlineNotificationScheduler } from './inline-notification-scheduler';
import { RecordingMessageSender } from './recording-message-sender';
import { RecordingPaymentScheduler } from './recording-payment-scheduler';
import { RecordingPushSender } from './recording-push-sender';
import { RecordingScheduler } from './recording-scheduler';

export interface TestContext {
  app: NestExpressApplication;
  http: () => ReturnType<typeof request>;
  messages: RecordingMessageSender;
  dataSource: DataSource;
  clock: FakeClock;
  scheduler: RecordingScheduler;
  paymentScheduler: RecordingPaymentScheduler;
  notificationScheduler: InlineNotificationScheduler;
  push: RecordingPushSender;
}

/**
 * `customize` remplace des providers, par exemple un port vers un module pas encore livré.
 * Par défaut : horloge pilotable et tâches différées (réservation, paiement) enregistrées, sans
 * Redis. Paiements : prestataire simulé (PAYMENTS_PROVIDER=fake). Notifications : envoyées dans
 * la requête, les envois différés attendent `notificationScheduler.runDue()`.
 */
export async function createTestApp(
  customize: (builder: TestingModuleBuilder) => TestingModuleBuilder = (builder) => builder,
): Promise<TestContext> {
  const messages = new RecordingMessageSender();
  const clock = new FakeClock();
  const scheduler = new RecordingScheduler();
  const paymentScheduler = new RecordingPaymentScheduler();
  const notificationScheduler = new InlineNotificationScheduler(clock);
  const push = new RecordingPushSender();
  const moduleRef = await customize(
    Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MessageSender)
      .useValue(messages)
      .overrideProvider(Clock)
      .useValue(clock)
      .overrideProvider(BookingScheduler)
      .useValue(scheduler)
      .overrideProvider(PaymentScheduler)
      .useValue(paymentScheduler)
      .overrideProvider(NotificationScheduler)
      .useValue(notificationScheduler)
      .overrideProvider(PushSender)
      .useValue(push),
  ).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    logger: false,
    rawBody: true,
  });
  configureApp(app);
  await app.init();
  notificationScheduler.attach(app.get(NotificationJobRunner));
  return {
    app,
    messages,
    clock,
    scheduler,
    paymentScheduler,
    notificationScheduler,
    push,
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
