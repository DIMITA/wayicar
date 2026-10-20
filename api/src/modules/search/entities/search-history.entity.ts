import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

/** Dernières recherches d'un utilisateur connecté (MFC-04A §3). Une ligne par recherche distincte. */
@Entity('search_history')
@Index(['userId', 'fingerprint'], { unique: true })
@Index(['userId', 'searchedAt'])
export class SearchHistoryEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  /** SHA-256 de historyFingerprint(criteria). */
  @Column({ type: 'char', length: 64 })
  fingerprint: string;

  @Column({ type: 'jsonb' })
  criteria: Record<string, unknown>;

  @Column({ type: 'timestamptz' })
  searchedAt: Date;
}
