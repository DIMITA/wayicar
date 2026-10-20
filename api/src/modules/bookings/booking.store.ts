import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { AuthUser } from '../../common/auth/auth-user';
import { conflict } from '../../common/errors/domain-error';
import { UserRole } from '../users/entities/user.entity';
import {
  BookingAction,
  BookingParty,
  BookingStatus,
  nextBookingStatus,
} from './domain/booking-status';
import { BookingEvent } from './entities/booking-event.entity';
import { Booking } from './entities/booking.entity';
import { actionForbidden, applyBookingRule, bookingNotFound } from './bookings.errors';

export interface EventEntry {
  type: string;
  actorId: string | null;
  fromStatus?: BookingStatus | null;
  toStatus?: BookingStatus | null;
  details?: Record<string, unknown>;
}

export interface TransitionCommand {
  booking: Booking;
  action: BookingAction;
  actorId: string | null;
  changes?: QueryDeepPartialEntity<Booking>;
  details?: Record<string, unknown>;
  /** Écritures liées, dans la même transaction. */
  alongside?: (manager: EntityManager) => Promise<void>;
  manager?: EntityManager;
}

export interface Viewer {
  user: AuthUser;
  party: BookingParty;
}

const STAFF = [UserRole.Admin, UserRole.Support];
export const isStaff = (user: AuthUser) => user.roles.some((role) => STAFF.includes(role));

/** Persistance : transitions gardées contre la concurrence (BR-03, MFC-05B §11) et chronologie. */
@Injectable()
export class BookingStore {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(BookingEvent) private readonly events: Repository<BookingEvent>,
  ) {}

  get manager(): EntityManager {
    return this.bookings.manager;
  }

  async getById(id: string, manager?: EntityManager): Promise<Booking> {
    const booking = await (manager ?? this.bookings.manager).findOneBy(Booking, { id });
    if (!booking) throw bookingNotFound();
    return booking;
  }

  /** Une réservation d'un tiers répond 404, comme si elle n'existait pas (MFC-05G §12). */
  viewerOf(booking: Booking, user: AuthUser): Viewer {
    if (booking.renterId === user.id) return { user, party: BookingParty.Renter };
    if (booking.ownerId === user.id) return { user, party: BookingParty.Owner };
    if (isStaff(user)) return { user, party: BookingParty.Admin };
    throw bookingNotFound();
  }

  /** Partie exigée pour l'action ; l'administration passe par ses propres routes. */
  assertParty(booking: Booking, user: AuthUser, allowed: BookingParty[]): BookingParty {
    const party =
      booking.renterId === user.id
        ? BookingParty.Renter
        : booking.ownerId === user.id
          ? BookingParty.Owner
          : null;
    if (!party) throw bookingNotFound();
    if (!allowed.includes(party)) throw actionForbidden();
    return party;
  }

  async lock(manager: EntityManager, id: string): Promise<Booking> {
    const booking = await manager
      .getRepository(Booking)
      .createQueryBuilder('booking')
      .setLock('pessimistic_write')
      .where('booking.id = :id', { id })
      .getOne();
    if (!booking) throw bookingNotFound();
    return booking;
  }

  async transition(command: TransitionCommand): Promise<Booking> {
    const { booking, action } = command;
    const from = booking.status;
    const to = applyBookingRule(() => nextBookingStatus(from, action));
    const run = async (manager: EntityManager) => {
      const result = await manager.update(
        Booking,
        { id: booking.id, status: from },
        { status: to, ...command.changes },
      );
      if (result.affected !== 1) {
        throw conflict(
          'BOOKING_STATUS_CHANGED',
          'La réservation a changé entre-temps. Rechargez-la puis réessayez.',
        );
      }
      await this.record(
        booking.id,
        {
          type: action,
          actorId: command.actorId,
          fromStatus: from,
          toStatus: to,
          details: command.details,
        },
        manager,
      );
      await command.alongside?.(manager);
      return this.getById(booking.id, manager);
    };
    return command.manager ? run(command.manager) : this.bookings.manager.transaction(run);
  }

  async record(bookingId: string, entry: EventEntry, manager?: EntityManager): Promise<void> {
    const repository = (manager ?? this.events.manager).getRepository(BookingEvent);
    await repository.save(
      repository.create({
        bookingId,
        type: entry.type,
        actorId: entry.actorId,
        fromStatus: entry.fromStatus ?? null,
        toStatus: entry.toStatus ?? null,
        details: entry.details ?? {},
      }),
    );
  }

  eventsOf(bookingId: string): Promise<BookingEvent[]> {
    return this.events.find({ where: { bookingId }, order: { sequence: 'ASC' } });
  }
}
