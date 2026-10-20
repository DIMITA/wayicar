import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

/** Filtres sauvegardés, restaurés à la prochaine connexion (MFC-04B §7). */
@Entity('saved_searches')
@Index(['userId', 'createdAt'])
export class SavedSearch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  /** Paramètres de recherche tels qu'envoyés à GET /search/vehicles, pagination exclue. */
  @Column({ type: 'jsonb' })
  criteria: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
