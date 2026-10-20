import { CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Vehicle } from '../../vehicles/entities/vehicle.entity';

/** Favori d'un utilisateur (MFC-04F), synchronisé entre ses appareils. */
@Entity('favorites')
@Index(['vehicleId'])
export class Favorite {
  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @PrimaryColumn({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  /** Suppression définitive du véhicule (MFC-03I) : le favori disparaît avec lui. */
  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
