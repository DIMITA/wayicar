import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

/** Second facteur d'un compte : application de codes (MFC-13A §6). */
@Entity('user_mfa')
export class UserMfa {
  @PrimaryColumn('uuid')
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  /** Chiffré avec PRIVATE_STORAGE_KEY. */
  @Column({ type: 'varchar', length: 255 })
  secretEncrypted: string;

  /** null : enrôlement commencé, pas encore confirmé par un premier code. */
  @Column({ type: 'timestamptz', nullable: true })
  enabledAt: Date | null;

  @Column({ type: 'bigint', nullable: true })
  lastStep: string | null;

  /** Empreintes des codes de secours restants. */
  @Column({ type: 'jsonb', default: [] })
  recoveryHashes: string[];
}
