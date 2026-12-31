import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';

export class AssistantQuestionDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 1000, { message: 'Posez votre question en 1 000 caractères au plus.' })
  question: string;

  /** Rendu par la réponse précédente, pour garder le fil. */
  @IsOptional()
  @IsUUID()
  conversationId?: string;
}
