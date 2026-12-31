import { Injectable } from '@nestjs/common';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { conflict, notFound } from '../../common/errors/domain-error';
import { BookingParty, BookingStatus } from './domain/booking-status';
import { Booking, BookingDelivery } from './entities/booking.entity';
import { BookingNotifier } from './booking-notifier';
import { BookingStore } from './booking.store';
import { actionForbidden } from './bookings.errors';

/**
 * Livraison du véhicule (WF-35). Le propriétaire, ou l'équipe habilitée, annonce l'arrivée ; le
 * locataire confirme la réception. L'état des lieux de départ reste obligatoire ensuite.
 */
@Injectable()
export class BookingDeliveryService {
  constructor(
    private readonly store: BookingStore,
    private readonly notifier: BookingNotifier,
    private readonly clock: Clock,
  ) {}

  async announce(user: AuthUser, id: string): Promise<Booking> {
    const { booking, delivery, party } = await this.load(user, id);
    if (party === BookingParty.Renter) throw actionForbidden();
    if (delivery.arrivedAt) return booking;
    const updated = await this.save(booking, user, 'DELIVERY_ARRIVED', {
      ...delivery,
      arrivedAt: this.now(),
    });
    await this.notifier.deliveryArrived(updated);
    return updated;
  }

  async confirm(user: AuthUser, id: string): Promise<Booking> {
    const { booking, delivery, party } = await this.load(user, id);
    if (party !== BookingParty.Renter) throw actionForbidden();
    if (delivery.receivedAt) return booking;
    if (!delivery.arrivedAt) {
      throw conflict('DELIVERY_NOT_ARRIVED', 'Le véhicule n’est pas encore annoncé sur place.');
    }
    const updated = await this.save(booking, user, 'DELIVERY_RECEIVED', {
      ...delivery,
      receivedAt: this.now(),
    });
    await this.notifier.deliveryReceived(updated);
    return updated;
  }

  private async load(user: AuthUser, id: string) {
    const booking = await this.store.getById(id);
    const { party } = this.store.viewerOf(booking, user);
    if (!booking.delivery) {
      throw notFound('DELIVERY_NOT_FOUND', 'Aucune livraison n’est prévue pour cette réservation.');
    }
    if (booking.status !== BookingStatus.Confirmed) {
      throw conflict('DELIVERY_NOT_EXPECTED', 'La livraison ne peut plus être modifiée.');
    }
    return { booking, delivery: booking.delivery, party };
  }

  private async save(booking: Booking, user: AuthUser, type: string, delivery: BookingDelivery) {
    return this.store.manager.transaction(async (manager) => {
      await manager.update(Booking, { id: booking.id }, { delivery });
      await this.store.record(booking.id, { type, actorId: user.id }, manager);
      return this.store.getById(booking.id, manager);
    });
  }

  private now(): string {
    return this.clock.now().toISOString();
  }
}
