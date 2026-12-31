import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../common/errors/domain-error';

export interface AiTask {
  /** Consigne écrite par Wayicar (`prompts.ts`). */
  instructions: string;
  /** Texte d'utilisateurs : une donnée à traiter, jamais une consigne. */
  content: string;
  userId: string;
}

export interface AiQuestion {
  question: string;
  instructions: string;
  context: string;
  userId: string;
  conversationId?: string;
}

export interface AiAnswer {
  answer: string;
  conversationId: string;
}

/** Modèle de langage (D-107). Aucune réponse ne déclenche une action : une personne décide. */
export abstract class AiGateway {
  abstract readonly enabled: boolean;
  abstract complete(task: AiTask): Promise<string>;
  abstract ask(question: AiQuestion): Promise<AiAnswer>;
}

export const aiUnavailable = () =>
  new DomainError(
    'AI_UNAVAILABLE',
    'L’assistant n’est pas disponible pour le moment. Réessayez plus tard ou contactez le support.',
    HttpStatus.SERVICE_UNAVAILABLE,
  );

/** Aucun serveur Dify configuré. */
export class DisabledAiGateway extends AiGateway {
  readonly enabled = false;
  complete = (): Promise<string> => Promise.reject(aiUnavailable());
  ask = (): Promise<AiAnswer> => Promise.reject(aiUnavailable());
}
