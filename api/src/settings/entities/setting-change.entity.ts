import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { SettingValue } from '../administrable-settings';

/**
 * Journal en ajout seul des réglages modifiés par l'administration (MFC-16 §5). La valeur en
 * vigueur d'une clé est celle de sa dernière ligne ; sans ligne, la valeur par défaut du code.
 */
@Entity('setting_changes')
@Index(['key', 'id'])
export class SettingChange {
  @PrimaryGeneratedColumn('identity', { type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 80 })
  key: string;

  @Column({ type: 'jsonb' })
  from: SettingValue;

  @Column({ type: 'jsonb' })
  to: SettingValue;

  @Column({ type: 'uuid' })
  actorId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
