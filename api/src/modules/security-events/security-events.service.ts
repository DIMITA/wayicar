import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { maskIp } from '../../common/masking/mask';
import { SecurityEvent, SecurityEventResult, SecurityEventType } from './security-event.entity';

export interface RecordSecurityEvent {
  type: SecurityEventType;
  userId: string | null;
  client: ClientContext;
  result?: SecurityEventResult;
  actorId?: string;
  metadata?: Record<string, unknown>;
}

export interface SecurityEventView {
  id: string;
  type: SecurityEventType;
  occurredAt: Date;
  ipMasked: string | null;
  device: string | null;
  result: SecurityEventResult;
}

@Injectable()
export class SecurityEventsService {
  constructor(
    @InjectRepository(SecurityEvent)
    private readonly events: Repository<SecurityEvent>,
  ) {}

  async record(event: RecordSecurityEvent): Promise<void> {
    await this.events.save(
      this.events.create({
        type: event.type,
        userId: event.userId,
        ip: event.client.ip,
        userAgent: event.client.userAgent,
        result: event.result ?? 'SUCCESS',
        actorId: event.actorId ?? null,
        metadata: event.metadata ?? {},
      }),
    );
  }

  async listForUser(userId: string, limit = 50): Promise<SecurityEventView[]> {
    const events = await this.events.find({
      where: { userId },
      order: { occurredAt: 'DESC' },
      take: limit,
    });
    return events.map((event) => ({
      id: event.id,
      type: event.type,
      occurredAt: event.occurredAt,
      ipMasked: maskIp(event.ip),
      device: event.userAgent,
      result: event.result,
    }));
  }
}
