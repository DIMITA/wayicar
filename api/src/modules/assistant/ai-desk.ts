import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { AiAnswer, AiGateway, AiQuestion, AiTask, aiUnavailable } from '../../ai/ai-gateway';
import { Clock } from '../../common/clock/clock';
import { tooManyRequests } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { AiUsage, AiUse } from './ai-usage.entity';

const HOUR_MS = 3_600_000;
/** Un modèle coupe les textes trop longs sans prévenir : la fin, la plus récente, est gardée. */
const MAX_CONTENT = 24_000;

/** Passage obligé vers le modèle de langage : fonction ouverte, limite par personne. */
@Injectable()
export class AiDesk {
  constructor(
    @InjectRepository(AiUsage) private readonly usages: Repository<AiUsage>,
    private readonly ai: AiGateway,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async complete(use: AiUse, task: AiTask): Promise<string> {
    await this.admit(use, task.userId);
    return this.ai.complete({ ...task, content: task.content.slice(-MAX_CONTENT) });
  }

  async ask(question: AiQuestion): Promise<AiAnswer> {
    await this.admit('ASSISTANT', question.userId);
    return this.ai.ask(question);
  }

  private async admit(use: AiUse, userId: string): Promise<void> {
    if (!this.ai.enabled) throw aiUnavailable();
    const now = this.clock.now();
    const since = new Date(now.getTime() - HOUR_MS);
    const used = await this.usages.countBy({ userId, createdAt: MoreThan(since) });
    if (used >= this.settings.get('assistant.maxPerHour')) {
      throw tooManyRequests(
        'AI_TOO_MANY',
        'Vous avez beaucoup sollicité l’assistant. Réessayez dans une heure.',
      );
    }
    await this.usages.insert({ userId, use, createdAt: now });
  }
}
