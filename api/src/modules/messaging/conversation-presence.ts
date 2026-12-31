import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Presence, RealtimeHub } from '../../realtime/realtime-hub';
import { Conversation } from './conversation-access';

const UNKNOWN: Presence = { online: false, lastSeenAt: null };

/** « En ligne » et « Vu le … » (D-102), entre deux personnes qui se parlent seulement. */
@Injectable()
export class ConversationPresence implements OnModuleInit {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly live: RealtimeHub,
  ) {}

  onModuleInit(): void {
    this.live.onPresence = async (userId, online) => {
      if (await this.isHidden(userId)) return;
      const partners = await this.partnersOf(userId);
      this.live.publish(partners, { type: 'PRESENCE', userId, online });
    };
  }

  /** Rien après un blocage, à la clôture, ou si la personne a choisi de ne pas la montrer. */
  async of(conversation: Conversation): Promise<Presence> {
    const { counterpartId, open, blockedByMe, blockedByOther } = conversation;
    if (!open || blockedByMe || blockedByOther || (await this.isHidden(counterpartId))) {
      return UNKNOWN;
    }
    return (await this.live.presenceOf([counterpartId])).get(counterpartId) ?? UNKNOWN;
  }

  private async isHidden(userId: string): Promise<boolean> {
    const [row] = await this.database.query<{ shown: boolean }[]>(
      `SELECT COALESCE((privacy->>'showPresence')::boolean, true) AS shown
         FROM user_preferences WHERE "userId" = $1`,
      [userId],
    );
    return row?.shown === false;
  }

  private async partnersOf(userId: string): Promise<string[]> {
    const rows = await this.database.query<{ id: string }[]>(
      `SELECT DISTINCT CASE WHEN b."renterId" = $1 THEN b."ownerId" ELSE b."renterId" END AS id
         FROM bookings b
        WHERE (b."renterId" = $1 OR b."ownerId" = $1)
          AND b.status IN ('PENDING_OWNER', 'PENDING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS', 'DISPUTED')
          AND NOT EXISTS (SELECT 1 FROM user_blocks u
                           WHERE (u."blockerId" = b."renterId" AND u."blockedId" = b."ownerId")
                              OR (u."blockerId" = b."ownerId" AND u."blockedId" = b."renterId"))`,
      [userId],
    );
    return rows.map(({ id }) => id);
  }
}
