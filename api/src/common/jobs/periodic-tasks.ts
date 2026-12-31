import { Global, Injectable, Logger, Module } from '@nestjs/common';

export interface PeriodicTask {
  name: string;
  /** Relit l'état et ne fait rien s'il n'y a rien à faire : la tâche est rejouée à chaque balayage. */
  run: () => Promise<unknown>;
}

/** Travaux de fond des modules, lancés par le balayage régulier (`PaymentWorker`). */
@Injectable()
export class PeriodicTasks {
  private readonly logger = new Logger('PeriodicTasks');
  private readonly tasks: PeriodicTask[] = [];

  register(task: PeriodicTask): void {
    this.tasks.push(task);
  }

  /** L'échec d'une tâche n'empêche pas les suivantes. */
  async runAll(): Promise<void> {
    for (const { name, run } of this.tasks) {
      try {
        await run();
      } catch (error) {
        this.logger.error(`${name} : ${String(error)}`);
      }
    }
  }
}

@Global()
@Module({ providers: [PeriodicTasks], exports: [PeriodicTasks] })
export class PeriodicTasksModule {}
