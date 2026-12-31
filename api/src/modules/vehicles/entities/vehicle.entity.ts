import type { Point } from 'typeorm';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CancellationPolicy } from '../../bookings/domain/cancellation';
import { User } from '../../users/entities/user.entity';
import type { DeliveryOffer } from '../domain/vehicle-delivery';
import { Energy, Transmission } from '../domain/vehicle-details';
import type { VehicleOption } from '../domain/vehicle-features';
import type { AutomaticDiscounts } from '../domain/vehicle-pricing';
import { VehicleStatus } from '../domain/vehicle-status';

/**
 * Fiche véhicule (MFC-03). L'adresse exacte et les coordonnées ne sont jamais exposées au public :
 * seuls la ville et le quartier (locationLabel) le sont.
 */
@Entity('vehicles')
@Index('uq_vehicles_plate_live', ['plateNumber'], {
  unique: true,
  where: `status NOT IN ('ARCHIVED', 'DELETED')`,
})
@Index('uq_vehicles_vin_live', ['vin'], {
  unique: true,
  where: `vin IS NOT NULL AND status NOT IN ('ARCHIVED', 'DELETED')`,
})
@Index(['ownerId', 'status'])
@Index(['status', 'submittedAt'])
@Index(['status', 'dailyPrice'])
@Index(['status', 'publishedAt'])
/** Index d'expression et GIN, créés à la main par la migration Mfc04Search (recherche MFC-04). */
@Index('idx_vehicles_city_published', { synchronize: false })
@Index('idx_vehicles_equipment', { synchronize: false })
export class Vehicle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  @Column({ type: 'varchar', length: 30, default: VehicleStatus.Draft })
  status: VehicleStatus;

  /** Motif de la dernière décision (refus, corrections, suspension). */
  @Column({ type: 'varchar', length: 40, nullable: true })
  statusReason: string | null;

  /** Message adressé au propriétaire avec la décision. */
  @Column({ type: 'text', nullable: true })
  statusMessage: string | null;

  @Column({ type: 'varchar', length: 60 })
  brand: string;

  @Column({ type: 'varchar', length: 60 })
  model: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  version: string | null;

  @Column({ type: 'smallint' })
  year: number;

  @Column({ type: 'varchar', length: 20 })
  plateNumber: string;

  @Column({ type: 'char', length: 17, nullable: true })
  vin: string | null;

  @Column({ type: 'int', nullable: true })
  mileageKm: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  energy: Energy | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  transmission: Transmission | null;

  @Column({ type: 'smallint', nullable: true })
  seats: number | null;

  @Column({ type: 'smallint', nullable: true })
  doors: number | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  color: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  category: string | null;

  @Column({ type: 'smallint', nullable: true })
  powerHp: number | null;

  @Column({ type: 'smallint', nullable: true })
  trunkLitres: number | null;

  @Column({ type: 'smallint', nullable: true })
  evRangeKm: number | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  evPlugType: string | null;

  @Column({ type: 'smallint', nullable: true })
  evChargingKw: number | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 40, array: true, default: '{}' })
  equipment: string[];

  @Column({ type: 'jsonb', default: [] })
  options: VehicleOption[];

  @Column({ type: 'char', length: 2, nullable: true })
  countryCode: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city: string | null;

  /** Quartier ou repère affiché publiquement. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  locationLabel: string | null;

  /** Adresse exacte, communiquée au locataire une fois la réservation confirmée (MFC-05). */
  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  /** Interrogé par la recherche géographique (MFC-04). */
  @Index({ spatial: true })
  @Column({ type: 'geography', spatialFeatureType: 'Point', srid: 4326, nullable: true })
  location: Point | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  handoverStartTime: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  handoverEndTime: string | null;

  @Column({ type: 'int', nullable: true })
  dailyPrice: number | null;

  /** null : pas de location à la demi-journée. */
  @Column({ type: 'int', nullable: true })
  halfDayPrice: number | null;

  /** Samedi et dimanche ; null : prix journalier (MFC-12E). */
  @Column({ type: 'int', nullable: true })
  weekendPrice: number | null;

  @Column({ type: 'jsonb', nullable: true })
  automaticDiscounts: AutomaticDiscounts | null;

  /** Préavis demandé avant un départ (MFC-12M). 0 : délai minimum de la plateforme. */
  @Column({ type: 'smallint', default: 0 })
  minNoticeHours: number;

  /** Traceur GPS actif, signalé au locataire avant de réserver (WF-38). */
  @Column({ type: 'boolean', default: false })
  trackerActive: boolean;

  /** Secret du lien d'abonnement iCal ; null : lien coupé. */
  @Index('uq_vehicles_calendar_token', { unique: true })
  @Column({ type: 'varchar', length: 64, nullable: true })
  calendarToken: string | null;

  /** null : pas de livraison (WF-35). */
  @Column({ type: 'jsonb', nullable: true })
  delivery: DeliveryOffer | null;

  @Column({ type: 'smallint', default: 0 })
  weeklyDiscountPercent: number;

  @Column({ type: 'smallint', default: 0 })
  monthlyDiscountPercent: number;

  @Column({ type: 'smallint', default: 1 })
  minRentalDays: number;

  @Column({ type: 'smallint', nullable: true })
  maxRentalDays: number | null;

  /** null : kilométrage illimité. */
  @Column({ type: 'int', nullable: true })
  includedKmPerDay: number | null;

  @Column({ type: 'int', nullable: true })
  extraKmPrice: number | null;

  /** Caution encaissée avec la location et restituée après le check-out (D-001). 0 : sans caution. */
  @Column({ type: 'int', default: 0 })
  depositAmount: number;

  /** null : politique par défaut de la plateforme (bookings.defaultCancellationPolicy). */
  @Column({ type: 'varchar', length: 20, nullable: true })
  cancellationPolicy: CancellationPolicy | null;

  @Column({ type: 'boolean', default: false })
  instantBooking: boolean;

  @Column({ type: 'text', nullable: true })
  rentalRules: string | null;

  /**
   * Note moyenne des avis validés, recalculée par MFC-10 (BR-06) ; lue par la recherche (MFC-04).
   * null : aucun avis.
   */
  @Column({
    type: 'numeric',
    precision: 3,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  ratingAverage: number | null;

  @Column({ type: 'int', default: 0 })
  ratingCount: number;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  archivedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
