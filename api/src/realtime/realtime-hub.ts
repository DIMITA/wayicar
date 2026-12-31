import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { finalize, interval, map, merge, Observable, Subject, takeUntil, timer } from 'rxjs';
import { In, Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { tooManyRequests } from '../common/errors/domain-error';
import { UserPresence } from './user-presence.entity';

export type LiveEvent =
  | { type: 'MESSAGE' | 'READ'; bookingId: string }
  | { type: 'PRESENCE'; userId: string; online: boolean }
  | { type: 'PING' };

export interface Presence {
  online: boolean;
  lastSeenAt: Date | null;
}

const PING_MS = 25_000;
/** Le jeton d'accès est vérifié à l'ouverture : la connexion se rouvre avant d'être trop vieille. */
const MAX_AGE_MS = 10 * 60_000;
/** Une coupure de réseau courte ne fait pas clignoter « En ligne ». */
const GRACE_MS = 30_000;
const MAX_CONNECTIONS = 5;

/**
 * Connexions ouvertes des applications (D-102). Un évènement dit quoi relire, jamais le contenu.
 * L'état vit dans ce processus : avec plusieurs instances de l'API, relayer `publish` par Redis.
 */
@Injectable()
export class RealtimeHub implements OnApplicationShutdown {
  private readonly connections = new Map<string, Set<Subject<LiveEvent>>>();
  private readonly closed = new Subject<void>();
  private readonly departures = new Map<string, NodeJS.Timeout>();
  /** Prévenu des arrivées et des départs. */
  onPresence: (userId: string, online: boolean) => Promise<void> = () => Promise.resolve();

  constructor(
    @InjectRepository(UserPresence) private readonly presences: Repository<UserPresence>,
    private readonly clock: Clock,
  ) {}

  onApplicationShutdown(): void {
    this.closed.next();
    for (const timeout of this.departures.values()) clearTimeout(timeout);
  }

  connect(userId: string): Observable<LiveEvent> {
    const mine = this.connections.get(userId) ?? new Set();
    if (mine.size >= MAX_CONNECTIONS) {
      throw tooManyRequests('LIVE_TOO_MANY', 'Trop de connexions ouvertes sur ce compte.');
    }
    const channel = new Subject<LiveEvent>();
    this.connections.set(userId, mine.add(channel));
    this.arrive(userId, mine.size === 1);
    const pings = interval(PING_MS).pipe(map((): LiveEvent => ({ type: 'PING' })));
    return merge(channel, pings).pipe(
      takeUntil(merge(timer(MAX_AGE_MS), this.closed)),
      finalize(() => this.leave(userId, channel)),
    );
  }

  publish(userIds: string[], event: LiveEvent): void {
    for (const userId of userIds) {
      for (const channel of this.connections.get(userId) ?? []) channel.next(event);
    }
  }

  async presenceOf(userIds: string[]): Promise<Map<string, Presence>> {
    const seen = await this.presences.findBy({ userId: In(userIds) });
    const lastSeen = new Map(seen.map(({ userId, lastSeenAt }) => [userId, lastSeenAt]));
    return new Map(
      userIds.map((userId) => [
        userId,
        { online: this.isOnline(userId), lastSeenAt: lastSeen.get(userId) ?? null },
      ]),
    );
  }

  private isOnline = (userId: string) =>
    this.connections.has(userId) || this.departures.has(userId);

  private arrive(userId: string, first: boolean): void {
    const departure = this.departures.get(userId);
    clearTimeout(departure);
    this.departures.delete(userId);
    if (first && !departure) void this.announce(userId, true);
  }

  private leave(userId: string, channel: Subject<LiveEvent>): void {
    const mine = this.connections.get(userId);
    mine?.delete(channel);
    if (mine?.size) return;
    this.connections.delete(userId);
    const departure = setTimeout(() => {
      this.departures.delete(userId);
      void this.announce(userId, false);
    }, GRACE_MS);
    this.departures.set(userId, departure.unref());
  }

  /** Une présence manquée ne doit jamais couper la messagerie. */
  private async announce(userId: string, online: boolean): Promise<void> {
    try {
      await this.presences.upsert({ userId, lastSeenAt: this.clock.now() }, ['userId']);
      await this.onPresence(userId, online);
    } catch {
      // Compte supprimé entre-temps, ou base momentanément injoignable.
    }
  }
}
