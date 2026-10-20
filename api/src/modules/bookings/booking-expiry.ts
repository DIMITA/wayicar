import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { DomainError } from '../../common/errors/domain-error';
import { isOverdue } from './domain/booking-deadlines';
import { BookingAction, BookingStatus } from './domain/booking-status';
import { Booking } from './entities/booking.entity';
import { BookingLedger } from './booking-ledger';
import { BookingNotifier } from './booking-notifier';
import { BookingStore } from './booking.store';
import { BookingJob, BookingScheduler } from './ports/booking-scheduler';

export interface ExpiredBooking {
  booking: Booking;
  awaitedPayment: boolean;
}

/**
 * Expiration des demandes sans réponse et des acceptations non payées (RG-BOOK-02, D-002).
 * Appliquée à la lecture, par la tâche différée et par le balayage : la première qui passe gagne,
 * les autres ne font rien.
 */
@Injectable()
export class BookingExpiry {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    private readonly store: BookingStore,
    private readonly ledger: BookingLedger,
    private readonly notifier: BookingNotifier,
    private readonly scheduler: BookingScheduler,
    private readonly clock: Clock,
  ) {}

  async refresh(booking: Booking): Promise<Booking> {
    if (!isOverdue(booking, this.clock.now())) return booking;
    const expired = await this.expire(booking);
    if (!expired) return this.store.getById(booking.id);
    await this.afterExpiry([expired]);
    return expired.booking;
  }

  /**
   * Expire, dans la transaction de l'appelant, les réservations échues d'un véhicule : la contrainte
   * d'exclusion les compterait encore. L'appelant lance afterExpiry après validation.
   */
  async expireOverdueOfVehicle(
    manager: EntityManager,
    vehicleId: string,
  ): Promise<ExpiredBooking[]> {
    const overdue = await this.overdueQuery(manager.getRepository(Booking))
      .andWhere('booking.vehicleId = :vehicleId', { vehicleId })
      .getMany();
    const expired: ExpiredBooking[] = [];
    for (const booking of overdue) {
      const result = await this.expire(booking, manager);
      if (result) expired.push(result);
    }
    return expired;
  }

  async afterExpiry(expired: ExpiredBooking[]): Promise<void> {
    for (const { booking, awaitedPayment } of expired) {
      await this.ledger.cancelPending(booking.id);
      await this.scheduler.cancel(BookingJob.OwnerResponse, booking.id);
      await this.scheduler.cancel(BookingJob.PaymentDeadline, booking.id);
      await this.notifier.expired(booking, awaitedPayment);
    }
  }

  /** Balayage de secours, éventuellement limité aux réservations d'un utilisateur. */
  async sweep(userId?: string): Promise<number> {
    const query = this.overdueQuery(this.bookings);
    if (userId) {
      query.andWhere(
        new Brackets((where) =>
          where
            .where('booking.renterId = :userId', { userId })
            .orWhere('booking.ownerId = :userId', { userId }),
        ),
      );
    }
    const overdue = await query.getMany();
    for (const booking of overdue) await this.refresh(booking);
    return overdue.length;
  }

  private overdueQuery(repository: Repository<Booking>) {
    return repository
      .createQueryBuilder('booking')
      .where(
        new Brackets((where) =>
          where
            .where('booking.status = :pendingOwner AND booking.responseDeadline <= :now')
            .orWhere('booking.status = :pendingPayment AND booking.paymentDeadline <= :now'),
        ),
      )
      .setParameters({
        pendingOwner: BookingStatus.PendingOwner,
        pendingPayment: BookingStatus.PendingPayment,
        now: this.clock.now(),
      });
  }

  private async expire(booking: Booking, manager?: EntityManager): Promise<ExpiredBooking | null> {
    const awaitedPayment = booking.status === BookingStatus.PendingPayment;
    try {
      const expired = await this.store.transition({
        booking,
        action: BookingAction.Expire,
        actorId: null,
        changes: { expiredAt: this.clock.now() },
        details: {
          deadline: awaitedPayment ? booking.paymentDeadline : booking.responseDeadline,
        },
        manager,
      });
      return { booking: expired, awaitedPayment };
    } catch (error) {
      if (error instanceof DomainError && error.code === 'BOOKING_STATUS_CHANGED') return null;
      throw error;
    }
  }
}
