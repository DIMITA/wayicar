import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Booking } from '../../bookings/entities/booking.entity';
import { User } from '../../users/entities/user.entity';
import type { Language } from '../../users/entities/user-preferences.entity';

/** Message d'une réservation (WF-16). Jamais supprimé : il peut servir de preuve (MFC-12K §5). */
@Entity('booking_messages')
@Index(['bookingId', 'sequence'])
@Check('ck_booking_messages_content', `"body" IS NOT NULL OR "storageKey" IS NOT NULL`)
export class BookingMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'bigint' })
  @Generated('increment')
  sequence: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  @Column({ type: 'uuid' })
  authorId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'authorId' })
  author?: User;

  @Column({ type: 'uuid' })
  recipientId: string;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  body: string | null;

  /** Des coordonnées ont été masquées à l'envoi. */
  @Column({ type: 'boolean', default: false })
  masked: boolean;

  /** Réponse automatique du propriétaire. */
  @Column({ type: 'boolean', default: false })
  automatic: boolean;

  @Column({ type: 'varchar', length: 120, nullable: true })
  storageKey: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  mime: string | null;

  @Column({ type: 'int', nullable: true })
  bytes: number | null;

  @Column({ type: 'char', length: 64, nullable: true })
  sha256: string | null;

  /** Durée d'un message vocal. */
  @Column({ type: 'int', nullable: true })
  durationMs: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  /** Retiré du fil par la modération ; le contenu reste conservé. */
  @Column({ type: 'timestamptz', nullable: true })
  hiddenAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

/** Traduction gardée : un message ne se traduit qu'une fois par langue. */
@Entity('message_translations')
export class MessageTranslation {
  @PrimaryColumn({ type: 'uuid' })
  messageId: string;

  @PrimaryColumn({ type: 'varchar', length: 2 })
  language: Language;

  @ManyToOne(() => BookingMessage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'messageId' })
  message?: BookingMessage;

  @Column({ type: 'text' })
  text: string;
}

/** Rangement propre à chaque personne. */
@Entity('conversation_settings')
export class ConversationSettings {
  @PrimaryColumn({ type: 'uuid' })
  bookingId: string;

  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => Booking, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  @Column({ type: 'boolean', default: false })
  pinned: boolean;

  @Column({ type: 'boolean', default: false })
  archived: boolean;
}

@Entity('user_blocks')
@Check('ck_user_blocks_distinct', `"blockerId" <> "blockedId"`)
export class UserBlock {
  @PrimaryColumn({ type: 'uuid' })
  blockerId: string;

  @PrimaryColumn({ type: 'uuid' })
  blockedId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

@Entity('messaging_preferences')
export class MessagingPreferences {
  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'jsonb', default: [] })
  quickReplies: string[];

  /** Envoyée au premier message d'un locataire ; null : aucune. */
  @Column({ type: 'varchar', length: 500, nullable: true })
  autoReply: string | null;

  /** Traduire les messages reçus sans le demander. */
  @Column({ type: 'boolean', default: false })
  autoTranslate: boolean;
}

export enum MessageReportStatus {
  Pending = 'PENDING',
  Upheld = 'UPHELD',
  Dismissed = 'DISMISSED',
}

@Entity('message_reports')
@Index('uq_message_reports_reporter', ['messageId', 'reporterId'], { unique: true })
@Index(['status', 'createdAt'])
export class MessageReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  messageId: string;

  @ManyToOne(() => BookingMessage, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'messageId' })
  message?: BookingMessage;

  @Column({ type: 'uuid' })
  reporterId: string;

  @Column({ type: 'varchar', length: 500 })
  reason: string;

  @Column({ type: 'varchar', length: 12, default: MessageReportStatus.Pending })
  status: MessageReportStatus;

  @Column({ type: 'uuid', nullable: true })
  decidedBy: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  decisionReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
