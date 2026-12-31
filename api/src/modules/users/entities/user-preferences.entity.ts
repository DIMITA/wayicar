import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { User } from './user.entity';

export type Language = 'fr' | 'en';

export interface NotificationChannels {
  push: boolean;
  sms: boolean;
  whatsapp: boolean;
  email: boolean;
}

export interface PrivacyPreferences {
  showPhoto: boolean;
  showCity: boolean;
  /** « En ligne » dans la messagerie ; absent d'un ancien choix : montré. */
  showPresence?: boolean;
}

export interface SearchPreferences {
  defaultCity: string | null;
}

export const DEFAULT_PREFERENCES = {
  language: 'fr' as Language,
  notificationChannels: {
    push: true,
    sms: true,
    whatsapp: true,
    email: true,
  } as NotificationChannels,
  privacy: { showPhoto: true, showCity: true, showPresence: true } as PrivacyPreferences,
  gpsAllowed: false,
  cookiesAccepted: false,
  search: { defaultCity: null } as SearchPreferences,
};

@Entity('user_preferences')
export class UserPreferences {
  @PrimaryColumn('uuid')
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'varchar', length: 2, default: DEFAULT_PREFERENCES.language })
  language: Language;

  @Column({ type: 'jsonb' })
  notificationChannels: NotificationChannels;

  @Column({ type: 'jsonb' })
  privacy: PrivacyPreferences;

  @Column({ type: 'boolean', default: false })
  gpsAllowed: boolean;

  @Column({ type: 'boolean', default: false })
  cookiesAccepted: boolean;

  @Column({ type: 'jsonb' })
  search: SearchPreferences;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
