import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { User } from '../modules/users/entities/user.entity';

/** Dernière présence dans l'application (D-102). */
@Entity('user_presences')
export class UserPresence {
  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'timestamptz' })
  lastSeenAt: Date;
}
