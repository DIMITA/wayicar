import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { DisputeActorRole } from './dispute.entity';

/**
 * Message du dossier (MFC-11C §3, messagerie sécurisée). Son empreinte est inscrite au journal en
 * ajout seul : un message altéré se détecte. `internal` : note de l'équipe, invisible des parties.
 */
@Entity('dispute_messages')
@Index(['disputeId', 'createdAt'])
export class DisputeMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  disputeId: string;

  @Column({ type: 'uuid', nullable: true })
  authorId: string | null;

  @Column({ type: 'varchar', length: 10 })
  authorRole: DisputeActorRole;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'boolean', default: false })
  internal: boolean;

  /** Réponse à une demande de complément. */
  @Column({ type: 'boolean', default: false })
  answersInfo: boolean;

  @Column({ type: 'char', length: 64 })
  sha256: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
