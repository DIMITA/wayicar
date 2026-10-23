import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { formatXof } from '../../common/money/xof';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate as T } from '../../notifications/templates';
import { formatDateTime } from '../bookings/booking-notifier';
import type { Booking } from '../bookings/entities/booking.entity';
import { User } from '../users/entities/user.entity';
import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { FuelLevel } from './domain/inspection-checklist';
import { InspectionParty } from './domain/inspection-signing';
import type { InspectionReport } from './entities/inspection-report.entity';
import type { Inspection } from './entities/inspection.entity';

const FUEL_LABELS: Record<FuelLevel, string> = {
  [FuelLevel.Empty]: 'vide',
  [FuelLevel.Quarter]: '¼',
  [FuelLevel.Half]: '½',
  [FuelLevel.ThreeQuarters]: '¾',
  [FuelLevel.Full]: 'plein',
};

const STEP = { CHECK_IN: 'de départ', CHECK_OUT: 'de retour' } as const;

/** Notifications de MFC-08A §10, 08B §10, 08E §10 et des frais du retour (D-056). */
@Injectable()
export class InspectionNotifier {
  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async opened(booking: Booking, inspection: Inspection, by: InspectionParty): Promise<void> {
    await this.notify(otherOf(booking, by), T.InspectionOpened, booking, inspection);
  }

  async toValidate(booking: Booking, inspection: Inspection, by: InspectionParty): Promise<void> {
    await this.notify(otherOf(booking, by), T.InspectionToValidate, booking, inspection, {
      author: await this.firstName(partyUser(booking, by)),
      mileage: String(inspection.mileageKm ?? ''),
      fuel: inspection.fuelLevel ? FUEL_LABELS[inspection.fuelLevel] : '',
    });
  }

  async validated(booking: Booking, inspection: Inspection): Promise<void> {
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, T.InspectionValidated, booking, inspection);
    }
  }

  async refused(
    booking: Booking,
    inspection: Inspection,
    by: InspectionParty,
    reason: string,
  ): Promise<void> {
    await this.notify(otherOf(booking, by), T.InspectionRefused, booking, inspection, {
      author: await this.firstName(partyUser(booking, by)),
      reason,
    });
  }

  async damageDeclared(
    booking: Booking,
    inspection: Inspection,
    by: InspectionParty,
    zone: string,
  ): Promise<void> {
    await this.notify(otherOf(booking, by), T.InspectionDamageDeclared, booking, inspection, {
      author: await this.firstName(partyUser(booking, by)),
      zone,
    });
  }

  async feesToReview(booking: Booking, report: InspectionReport): Promise<void> {
    const timezone = await this.timezone(booking);
    await this.notify(booking.renterId, T.ReturnFeesToReview, booking, null, {
      total: formatXof(report.totalAmount),
      deadline: report.claimDeadline ? formatDateTime(report.claimDeadline, timezone) : '',
      outstanding: outstandingText(report),
    });
  }

  async feesAccepted(booking: Booking, report: InspectionReport): Promise<void> {
    await this.notify(booking.ownerId, T.ReturnFeesAccepted, booking, null, {
      total: formatXof(report.totalAmount),
      retained: formatXof(report.retainedAmount),
    });
  }

  async feesContested(booking: Booking): Promise<void> {
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, T.ReturnFeesContested, booking, null);
    }
  }

  async feesApplied(booking: Booking, report: InspectionReport): Promise<void> {
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, T.ReturnFeesApplied, booking, null, {
        retained: formatXof(report.retainedAmount),
        outstanding: userId === booking.renterId ? outstandingText(report) : '',
      });
    }
  }

  private async notify(
    userId: string,
    template: T,
    booking: Booking,
    inspection: Inspection | null,
    extra: Record<string, string> = {},
  ): Promise<void> {
    const vehicle = await this.vehicles.findOneBy({ id: booking.vehicleId });
    await this.notifications.notify({
      userId,
      template,
      link: { type: 'BOOKING', id: booking.id },
      params: {
        reference: booking.reference,
        vehicle: vehicle ? `${vehicle.brand} ${vehicle.model}` : 'le véhicule',
        step: inspection ? STEP[inspection.phase] : '',
        ...extra,
      },
    });
  }

  private async timezone(booking: Booking): Promise<string> {
    const vehicle = await this.vehicles.findOneBy({ id: booking.vehicleId });
    return timezoneOf(vehicle?.countryCode ?? null);
  }

  private async firstName(userId: string): Promise<string> {
    return (await this.users.findOneBy({ id: userId }))?.firstName ?? 'L’autre partie';
  }
}

const partyUser = (booking: Booking, party: InspectionParty) =>
  party === InspectionParty.Renter ? booking.renterId : booking.ownerId;

const otherOf = (booking: Booking, party: InspectionParty) =>
  party === InspectionParty.Renter ? booking.ownerId : booking.renterId;

const outstandingText = (report: InspectionReport) =>
  report.outstandingAmount > 0
    ? ` Les frais dépassent la caution : ${formatXof(report.outstandingAmount)} restent dus, le support Wayicar vous contactera.`
    : '';
