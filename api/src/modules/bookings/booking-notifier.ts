import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { formatXof } from '../../common/money/xof';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate as T } from '../../notifications/templates';
import { User } from '../users/entities/user.entity';
import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { BookingParty } from './domain/booking-status';
import type { CancellationOutcome } from './domain/cancellation';
import { BookingChange } from './entities/booking-change.entity';
import { Booking } from './entities/booking.entity';

type Params = Record<string, string>;

const CANCELLED_BY: Record<BookingParty, string> = {
  [BookingParty.Renter]: 'le locataire',
  [BookingParty.Owner]: 'le propriétaire',
  [BookingParty.Admin]: "l'équipe Wayicar",
  [BookingParty.System]: "l'équipe Wayicar",
};

export function formatDateTime(instant: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('day')}/${part('month')}/${part('year')} à ${part('hour')}:${part('minute')}`;
}

/** Notifications de chaque transition qui concerne une partie (MFC-05 §11, MFC-05A à E §10). */
@Injectable()
export class BookingNotifier {
  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async requested(booking: Booking): Promise<void> {
    const params = await this.params(booking);
    const renter = await this.users.findOneBy({ id: booking.renterId });
    await this.notify(booking.ownerId, T.BookingRequested, {
      ...params,
      renter: renter?.firstName ?? 'Un locataire',
      deadline: this.at(booking.responseDeadline, params),
      message: booking.renterMessage ? `Message : « ${booking.renterMessage} »` : '',
    });
    await this.notify(booking.renterId, T.BookingRequestSent, {
      ...params,
      deadline: this.at(booking.responseDeadline, params),
    });
  }

  async paymentRequired(booking: Booking, template = T.BookingPaymentRequired): Promise<void> {
    const params = await this.params(booking);
    await this.notify(booking.renterId, template, {
      ...params,
      amount: formatXof(booking.totalAmount),
      deadline: this.at(booking.paymentDeadline, params),
      message: booking.ownerMessage ? `Message du propriétaire : « ${booking.ownerMessage} »` : '',
    });
  }

  async refused(booking: Booking): Promise<void> {
    const params = await this.params(booking);
    await this.notify(booking.renterId, T.BookingRefused, {
      ...params,
      message: booking.ownerMessage ? `Message du propriétaire : « ${booking.ownerMessage} »` : '',
    });
  }

  async expired(booking: Booking, awaitedPayment: boolean): Promise<void> {
    const params = await this.params(booking);
    await this.notify(
      booking.renterId,
      awaitedPayment ? T.BookingPaymentExpired : T.BookingRequestExpired,
      params,
    );
    await this.notify(
      booking.ownerId,
      awaitedPayment ? T.BookingPaymentExpiredOwner : T.BookingRequestExpiredOwner,
      params,
    );
  }

  async paymentFailed(booking: Booking): Promise<void> {
    const params = await this.params(booking);
    await this.notify(booking.renterId, T.BookingPaymentFailed, {
      ...params,
      deadline: this.at(booking.paymentDeadline, params),
    });
  }

  async confirmed(booking: Booking): Promise<void> {
    const params = await this.params(booking);
    await this.notify(booking.renterId, T.BookingConfirmed, params);
    await this.notify(booking.ownerId, T.BookingConfirmedOwner, {
      ...params,
      amount: formatXof(booking.ownerPayoutAmount),
    });
  }

  async cancelled(booking: Booking, by: BookingParty, outcome: CancellationOutcome): Promise<void> {
    const params = await this.params(booking);
    const refund =
      outcome.refund.total > 0
        ? `Remboursement prévu : ${formatXof(outcome.refund.total)}, caution comprise.`
        : '';
    const author =
      by === BookingParty.Renter
        ? booking.renterId
        : by === BookingParty.Owner
          ? booking.ownerId
          : null;
    for (const userId of [booking.renterId, booking.ownerId]) {
      const refundText = userId === booking.renterId ? refund : '';
      if (userId === author) {
        await this.notify(userId, T.BookingCancellationConfirmed, {
          ...params,
          refund: refundText,
        });
      } else {
        await this.notify(userId, T.BookingCancelled, {
          ...params,
          cancelledBy: CANCELLED_BY[by],
          refund: refundText,
        });
      }
    }
  }

  async deliveryArrived(booking: Booking): Promise<void> {
    const params = await this.params(booking);
    const place = booking.delivery?.address ?? '';
    await this.notify(booking.renterId, T.BookingDeliveryArrived, { ...params, place });
  }

  async deliveryReceived(booking: Booking): Promise<void> {
    await this.notify(booking.ownerId, T.BookingDeliveryReceived, await this.params(booking));
  }

  async refund(booking: Booking, amount: number, completed: boolean): Promise<void> {
    const params = await this.params(booking);
    await this.notify(
      booking.renterId,
      completed ? T.BookingRefundCompleted : T.BookingRefundInitiated,
      { ...params, amount: formatXof(amount) },
    );
  }

  async changeRequested(
    booking: Booking,
    change: BookingChange,
    recipientId: string,
  ): Promise<void> {
    const params = await this.params(booking);
    await this.notify(recipientId, T.BookingChangeRequested, {
      ...params,
      period: this.period(change.startAt, change.endAt, params.timezone),
      deadline: this.at(change.responseDeadline, params),
      message: change.message ? `Message : « ${change.message} »` : '',
    });
  }

  async changeDecided(booking: Booking, change: BookingChange, accepted: boolean): Promise<void> {
    const params = await this.params(booking);
    const template = accepted ? T.BookingChangeAccepted : T.BookingChangeRefused;
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, template, {
        ...params,
        period: this.period(change.startAt, change.endAt, params.timezone),
      });
    }
  }

  async changeExpired(booking: Booking): Promise<void> {
    const params = await this.params(booking);
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, T.BookingChangeExpired, params);
    }
  }

  async changeWithdrawn(booking: Booking, recipientId: string): Promise<void> {
    await this.notify(recipientId, T.BookingChangeWithdrawn, await this.params(booking));
  }

  async changePaymentRequired(booking: Booking, change: BookingChange): Promise<void> {
    const params = await this.params(booking);
    await this.notify(booking.renterId, T.BookingChangePaymentRequired, {
      ...params,
      amount: formatXof(change.chargeAmount),
      deadline: this.at(change.paymentDeadline, params),
    });
  }

  async changeApplied(booking: Booking): Promise<void> {
    const params = await this.params(booking);
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, T.BookingChangeApplied, params);
    }
  }

  async checkInReminder(booking: Booking): Promise<void> {
    await this.both(booking, T.BookingCheckInReminder);
  }

  async started(booking: Booking): Promise<void> {
    await this.both(booking, T.BookingStarted);
  }

  async lateReturn(booking: Booking): Promise<void> {
    await this.both(booking, T.BookingLateReturn);
  }

  async completed(booking: Booking, disputeWindowHours: number): Promise<void> {
    const params = await this.params(booking);
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, T.BookingCompleted, {
        ...params,
        deposit:
          userId === booking.renterId && booking.depositAmount > 0
            ? `Votre caution de ${formatXof(booking.depositAmount)} sera restituée sous ${disputeWindowHours} h sans contestation.`
            : '',
      });
    }
  }

  async disputeOpened(booking: Booking, dispute: { id: string; reference: string }): Promise<void> {
    const params = { ...(await this.params(booking)), case: dispute.reference };
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notifications.notify({
        userId,
        template: T.BookingDisputeOpened,
        params,
        link: { type: 'DISPUTE', id: dispute.id },
      });
    }
  }

  async disputeResolved(booking: Booking, retained: number, comment: string | null): Promise<void> {
    const params = await this.params(booking);
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, T.BookingDisputeResolved, {
        ...params,
        amount: formatXof(retained),
        message: comment ?? '',
      });
    }
  }

  async depositReleased(booking: Booking, retained = 0): Promise<void> {
    const params = await this.params(booking);
    await this.notify(booking.renterId, T.BookingDepositReleased, {
      ...params,
      amount: formatXof(booking.depositAmount - retained),
      retained: retained > 0 ? ` Retenue pour les frais du retour : ${formatXof(retained)}.` : '',
    });
  }

  private async both(booking: Booking, template: T): Promise<void> {
    const params = await this.params(booking);
    for (const userId of [booking.renterId, booking.ownerId]) {
      await this.notify(userId, template, params);
    }
  }

  private async params(booking: Booking): Promise<Params> {
    const vehicle = await this.vehicles.findOneBy({ id: booking.vehicleId });
    const timezone = timezoneOf(vehicle?.countryCode ?? null);
    return {
      bookingId: booking.id,
      timezone,
      reference: booking.reference,
      vehicle: vehicle ? `${vehicle.brand} ${vehicle.model}` : 'le véhicule',
      period: this.period(booking.startAt, booking.endAt, timezone),
      start: formatDateTime(booking.startAt, timezone),
      end: formatDateTime(booking.endAt, timezone),
      address: [vehicle?.address, vehicle?.city].filter(Boolean).join(', '),
    };
  }

  private period(startAt: Date, endAt: Date, timezone: string): string {
    return `${formatDateTime(startAt, timezone)} au ${formatDateTime(endAt, timezone)}`;
  }

  private at(deadline: Date | null, params: Params): string {
    return deadline ? formatDateTime(deadline, params.timezone) : '';
  }

  /** Le lien ouvre la réservation depuis le centre de notifications (MFC-09D). */
  private notify(userId: string, template: T, params: Params): Promise<void> {
    const link = params.bookingId ? { type: 'BOOKING' as const, id: params.bookingId } : undefined;
    return this.notifications.notify({ userId, template, params, link });
  }
}
