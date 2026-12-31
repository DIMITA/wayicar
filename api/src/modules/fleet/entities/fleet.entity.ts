import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { FleetPermission } from '../../../common/auth/delegation';
import { User } from '../../users/entities/user.entity';

export enum MembershipStatus {
  Invited = 'INVITED',
  Active = 'ACTIVE',
  Declined = 'DECLINED',
  Removed = 'REMOVED',
}

/** Gestionnaire du parc d'un propriétaire (WF-36). */
@Entity('fleet_members')
@Index('uq_fleet_members_live', ['ownerId', 'phone'], {
  unique: true,
  where: `status IN ('INVITED', 'ACTIVE')`,
})
@Index(['userId', 'status'])
export class FleetMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  /** Numéro invité (E.164) : l'invitation attend un compte à ce numéro. */
  @Column({ type: 'varchar', length: 20 })
  phone: string;

  /** Renseigné à l'acceptation. */
  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'jsonb' })
  permissions: FleetPermission[];

  @Column({ type: 'varchar', length: 10 })
  status: MembershipStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  answeredAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  removedAt: Date | null;
}

/** Ce que fait un gestionnaire au nom du propriétaire, en ajout seul. */
@Entity('fleet_actions')
@Index(['ownerId', 'occurredAt'])
export class FleetAction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @Column({ type: 'uuid' })
  actorId: string;

  @Column({ type: 'varchar', length: 20 })
  permission: FleetPermission;

  @Column({ type: 'varchar', length: 10 })
  method: string;

  @Column({ type: 'varchar', length: 255 })
  path: string;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt: Date;
}
