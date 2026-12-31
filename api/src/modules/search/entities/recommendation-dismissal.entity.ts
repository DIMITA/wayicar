import { CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Vehicle } from '../../vehicles/entities/vehicle.entity';

/** Recommandation ignorée par l'utilisateur (MFC-15 §7) : le véhicule n'est plus proposé. */
@Entity('recommendation_dismissals')
export class RecommendationDismissal {
  @PrimaryColumn('uuid')
  userId: string;

  @PrimaryColumn('uuid')
  vehicleId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
