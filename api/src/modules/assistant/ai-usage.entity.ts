import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type AiUse = 'ASSISTANT' | 'SUMMARY' | 'TRANSLATION' | 'DISPUTE';

/** Un appel au modèle par une personne : sert à la limite horaire, sans aucun contenu. */
@Entity('ai_usages')
@Index(['userId', 'createdAt'])
export class AiUsage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 12 })
  use: AiUse;

  @Column({ type: 'timestamptz' })
  createdAt: Date;
}
