import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Exclusion,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Vehicle } from '../../vehicles/entities/vehicle.entity';
import type {
  PromoCodeTerms,
  QuoteDayLine,
  QuoteOptionLine,
} from '../../vehicles/domain/vehicle-pricing';
import { BookingParty, BookingStatus } from '../domain/booking-status';
import type { CancellationOutcome, RefundTier } from '../domain/cancellation';
import { CancellationPolicy } from '../domain/cancellation';
import type { HandoverReadings } from '../domain/handover';

/** Détail du devis figé à la réservation (MFC-05 §7 « le prix est figé »). */
export interface FrozenQuote {
  days: number;
  dayLines: QuoteDayLine[];
  baseAmount: number;
  promotionDiscount: number;
  longDurationDiscountPercent: number;
  longDurationDiscount: number;
  options: QuoteOptionLine[];
  /** Absent des réservations antérieures à la demi-journée. */
  halfDay?: boolean;
  /** Absent des réservations antérieures aux codes promo. */
  promoCode?: PromoCodeTerms | null;
  includedKm: number | null;
  extraKmPrice: number | null;
}

export enum DeliveryPlace {
  Home = 'HOME',
  Airport = 'AIRPORT',
  Other = 'OTHER',
}

/** Livraison demandée (WF-35) ; les frais sont figés et repris dans le devis. */
export interface BookingDelivery {
  kind: DeliveryPlace;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  fee: number;
  /** Instants ISO : véhicule annoncé sur place, puis reçu par le locataire. */
  arrivedAt: string | null;
  receivedAt: string | null;
}

export enum DepositStatus {
  /** Encaissée avec la location (D-001), en séquestre. */
  Held = 'HELD',
  /** Restitution demandée à MFC-06 après le délai de contestation. */
  ReleaseRequested = 'RELEASE_REQUESTED',
  /** Retenue totale ou partielle demandée à MFC-06 après décision de litige. */
  SettlementRequested = 'SETTLEMENT_REQUESTED',
  /** Rendue avec le remboursement d'une annulation. */
  Refunded = 'REFUNDED',
}

/**
 * Réservation (MFC-05). Le créneau [startAt, endAt[ d'un véhicule ne peut être occupé que par une
 * réservation à la fois : contrainte d'exclusion `ex_bookings_vehicle_period` (BR-03), dernier
 * garde-fou derrière le verrou de la ligne du véhicule. Statuts : HOLDING_STATUSES.
 */
@Entity('bookings')
@Check('ck_bookings_period', `"endAt" > "startAt"`)
@Check('ck_bookings_amounts', `"subtotal" >= 0 AND "depositAmount" >= 0 AND "totalAmount" >= 0`)
@Index('uq_bookings_reference', ['reference'], { unique: true })
@Index(['renterId', 'createdAt'])
@Index(['ownerId', 'createdAt'])
@Index(['vehicleId', 'status'])
@Index(['status', 'responseDeadline'])
@Index(['status', 'paymentDeadline'])
@Exclusion(
  'ex_bookings_vehicle_period',
  `USING gist ("vehicleId" WITH =, tstzrange("startAt", "endAt", '[)') WITH &&) WHERE (status IN ('PENDING_OWNER', 'PENDING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS'))`,
)
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Numéro lisible communiqué aux parties et au support (MFC-05G §4). */
  @Column({ type: 'varchar', length: 12 })
  reference: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'uuid' })
  renterId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'renterId' })
  renter?: User;

  /** Propriétaire au moment de la demande. */
  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  @Column({ type: 'varchar', length: 20 })
  status: BookingStatus;

  @Column({ type: 'timestamptz' })
  startAt: Date;

  @Column({ type: 'timestamptz' })
  endAt: Date;

  @Column({ type: 'boolean' })
  instantBooking: boolean;

  @Column({ type: 'varchar', length: 40, array: true, default: '{}' })
  options: string[];

  @Column({ type: 'jsonb', nullable: true })
  delivery: BookingDelivery | null;

  /** Message joint à la demande (réservation par conversation ; messagerie complète : MFC-09). */
  @Column({ type: 'text', nullable: true })
  renterMessage: string | null;

  @Column({ type: 'text', nullable: true })
  ownerMessage: string | null;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  @Column({ type: 'int' })
  rentalAmount: number;

  @Column({ type: 'int' })
  optionsAmount: number;

  @Column({ type: 'int' })
  subtotal: number;

  @Column({ type: 'smallint' })
  renterServiceFeePercent: number;

  @Column({ type: 'int' })
  serviceFeeAmount: number;

  @Column({ type: 'int' })
  depositAmount: number;

  @Column({ type: 'int' })
  totalAmount: number;

  @Column({ type: 'smallint' })
  commissionPercent: number;

  @Column({ type: 'int' })
  commissionAmount: number;

  @Column({ type: 'int' })
  ownerPayoutAmount: number;

  @Column({ type: 'jsonb' })
  quote: FrozenQuote;

  /** Entreprise au nom de laquelle la réservation est faite (WF-40). */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  companyId: string | null;

  /** Le locataire a accepté le traceur du véhicule (WF-38). */
  @Column({ type: 'timestamptz', nullable: true })
  trackerConsentAt: Date | null;

  /** Code promo du propriétaire utilisé (MFC-12E). */
  @Column({ type: 'uuid', nullable: true })
  promoCodeId: string | null;

  @Column({ type: 'varchar', length: 20 })
  cancellationPolicy: CancellationPolicy;

  /** Paliers figés : la politique en vigueur à la réservation s'applique (MFC-05D §6). */
  @Column({ type: 'jsonb' })
  cancellationTiers: RefundTier[];

  @Column({ type: 'timestamptz' })
  renterTermsAcceptedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  responseDeadline: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  paymentDeadline: Date | null;

  /** Accord du propriétaire, ou instant de la demande en réservation instantanée. */
  @Column({ type: 'timestamptz', nullable: true })
  acceptedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  refusedAt: Date | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  refusalReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  expiredAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  cancelledBy: BookingParty | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  cancellationReason: string | null;

  @Column({ type: 'jsonb', nullable: true })
  cancellationOutcome: CancellationOutcome | null;

  @Column({ type: 'jsonb', nullable: true })
  checkIn: HandoverReadings | null;

  @Column({ type: 'jsonb', nullable: true })
  checkOut: HandoverReadings | null;

  @Column({ type: 'timestamptz', nullable: true })
  checkedInAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  checkedOutAt: Date | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  depositStatus: DepositStatus | null;

  @Column({ type: 'int', nullable: true })
  depositRetainedAmount: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  disputeOpenedAt: Date | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  disputeReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  disputeResolvedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
