import { Injectable } from '@nestjs/common';
import { SettingsService } from '../../settings/settings.service';
import { disputeWindowEnd } from './domain/booking-deadlines';
import { BookingStatus } from './domain/booking-status';
import { Booking } from './entities/booking.entity';
import { BookingJob, BookingScheduler } from './ports/booking-scheduler';

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

/** Rappels et échéances d'une réservation confirmée (MFC-05E §10, RG-PAY-04). */
@Injectable()
export class BookingTimers {
  constructor(
    private readonly scheduler: BookingScheduler,
    private readonly settings: SettingsService,
  ) {}

  /** Rappel de check-in et alerte de retard, recalculés à chaque changement de dates. */
  async scheduleRental(booking: Booking): Promise<void> {
    if (booking.status === BookingStatus.Confirmed) {
      const hours = this.settings.get('bookings.checkInReminderHoursBefore');
      await this.scheduler.schedule({
        job: BookingJob.CheckInReminder,
        targetId: booking.id,
        runAt: new Date(booking.startAt.getTime() - hours * HOUR_MS),
      });
    }
    await this.scheduler.schedule({
      job: BookingJob.LateReturn,
      targetId: booking.id,
      runAt: this.lateReturnAt(booking),
    });
  }

  async scheduleDepositRelease(booking: Booking): Promise<void> {
    await this.scheduler.schedule({
      job: BookingJob.DepositRelease,
      targetId: booking.id,
      runAt: disputeWindowEnd(
        booking.checkedOutAt!,
        this.settings.get('bookings.disputeWindowHours'),
      ),
    });
  }

  lateReturnAt(booking: Booking): Date {
    return new Date(
      booking.endAt.getTime() + this.settings.get('bookings.lateReturnGraceMinutes') * MINUTE_MS,
    );
  }

  async cancel(bookingId: string, ...jobs: BookingJob[]): Promise<void> {
    for (const job of jobs) await this.scheduler.cancel(job, bookingId);
  }

  async cancelAll(bookingId: string): Promise<void> {
    await this.cancel(
      bookingId,
      BookingJob.OwnerResponse,
      BookingJob.PaymentDeadline,
      BookingJob.CheckInReminder,
      BookingJob.LateReturn,
      BookingJob.DepositRelease,
    );
  }
}
