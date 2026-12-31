import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { bookingNotFound } from '../bookings/bookings.errors';
import { BookingStatus } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { canBlock, conversationState, ConversationState } from './domain/messaging';
import { UserBlock } from './entities/messaging.entity';

export interface Conversation extends ConversationState {
  booking: Booking;
  counterpartId: string;
  blockedByMe: boolean;
  blockedByOther: boolean;
  canBlock: boolean;
}

const endedAt = (booking: Booking) =>
  booking.status === BookingStatus.Completed
    ? (booking.checkedOutAt ?? booking.endAt)
    : (booking.cancelledAt ?? booking.refusedAt ?? booking.expiredAt ?? booking.updatedAt);

/** Qui parle à qui, et s'ils le peuvent encore. */
@Injectable()
export class ConversationAccess {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(UserBlock) private readonly blocks: Repository<UserBlock>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** La conversation d'un tiers répond 404, comme si elle n'existait pas. */
  async open(bookingId: string, userId: string): Promise<Conversation> {
    const booking = await this.bookings.findOneBy({ id: bookingId });
    if (!booking || ![booking.renterId, booking.ownerId].includes(userId)) throw bookingNotFound();
    const counterpartId = booking.renterId === userId ? booking.ownerId : booking.renterId;
    const pair = [userId, counterpartId];
    const blocks = await this.blocks.findBy({ blockerId: In(pair), blockedId: In(pair) });
    return {
      booking,
      counterpartId,
      ...conversationState(
        { status: booking.status, endedAt: endedAt(booking) },
        this.clock.now(),
        this.settings.get('messaging.openDaysAfterEnd'),
      ),
      ...this.blockState(booking, userId, blocks),
    };
  }

  /** Un blocage est suspendu pendant une location : la remise et le retour restent possibles. */
  private blockState({ status }: Booking, userId: string, blocks: UserBlock[]) {
    const allowed = canBlock(status);
    return {
      canBlock: allowed,
      blockedByMe: allowed && blocks.some(({ blockerId }) => blockerId === userId),
      blockedByOther: allowed && blocks.some(({ blockedId }) => blockedId === userId),
    };
  }
}
