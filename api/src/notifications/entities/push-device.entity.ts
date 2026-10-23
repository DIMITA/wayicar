import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export enum DevicePlatform {
  Android = 'ANDROID',
  Ios = 'IOS',
  Web = 'WEB',
}

/** Appareil qui reçoit les push d'un utilisateur (MFC-09C). */
@Entity('push_devices')
export class PushDevice {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  @Index()
  userId: string;

  /** Un jeton n'appartient qu'à un appareil, donc à un seul compte à la fois. */
  @Column({ type: 'varchar', length: 4096, unique: true })
  token: string;

  @Column({ type: 'varchar', length: 10 })
  platform: DevicePlatform;

  @Column({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz' })
  lastSeenAt: Date;
}
