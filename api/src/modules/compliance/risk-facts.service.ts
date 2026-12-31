import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { User } from '../users/entities/user.entity';
import { RiskFacts } from './domain/risk';
import { ScreenedOperation } from './entities/compliance-alert.entity';
import { SanctionsScreening } from './sanctions-screening';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const CONNECTION_WINDOW_MS = 30 * DAY_MS;

/** Faits observés pour noter une opération : montants, échecs, connexions partagées. */
@Injectable()
export class RiskFactsService {
  private readonly logger = new Logger('RiskFacts');

  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly sanctions: SanctionsScreening,
    private readonly clock: Clock,
  ) {}

  async collect(user: User, operation: ScreenedOperation, amount: number): Promise<RiskFacts> {
    const now = this.clock.now().getTime();
    const [money, connections, sanctioned] = await Promise.all([
      this.money(user.id, new Date(now - DAY_MS)),
      this.connections(user.id, new Date(now - CONNECTION_WINDOW_MS)),
      this.isSanctioned(user),
    ]);
    const { lastTopUpAt } = money;
    const isWithdrawal = operation === ScreenedOperation.WalletWithdrawal;
    return {
      amount,
      amountToday: Number(money.amountToday),
      failedPaymentsToday: money.failures,
      accountAgeDays: (now - user.createdAt.getTime()) / DAY_MS,
      accountsOnIp: connections.ip,
      accountsOnDevice: connections.device,
      hoursSinceTopUp: isWithdrawal && lastTopUpAt ? (now - lastTopUpAt.getTime()) / HOUR_MS : null,
      sanctioned,
    };
  }

  private async money(userId: string, since: Date) {
    const [row] = await this.db.query<
      { amountToday: string; failures: number; lastTopUpAt: Date | null }[]
    >(
      `WITH moves AS (
         SELECT amount, status = 'FAILED' AS failed, status IN ('SUCCEEDED', 'PARTIALLY_REFUNDED', 'REFUNDED') AS done
           FROM payment_transactions WHERE "payerId" = $1 AND "closedAt" > $2
         UNION ALL
         SELECT amount, status = 'FAILED', status = 'SUCCEEDED'
           FROM wallet_top_ups WHERE "userId" = $1 AND "closedAt" > $2
         UNION ALL
         SELECT amount, false, status <> 'FAILED'
           FROM wallet_withdrawals WHERE "userId" = $1 AND "requestedAt" > $2
       )
       SELECT COALESCE(SUM(amount) FILTER (WHERE done), 0) AS "amountToday",
              COUNT(*) FILTER (WHERE failed)::int AS failures,
              (SELECT MAX("closedAt") FROM wallet_top_ups
                WHERE "userId" = $1 AND status = 'SUCCEEDED') AS "lastTopUpAt"
         FROM moves`,
      [userId, since],
    );
    return row;
  }

  /** Autres comptes connectés depuis la même adresse, puis depuis la même adresse et l'appareil. */
  private async connections(userId: string, since: Date) {
    const [row] = await this.db.query<{ ip: number; device: number }[]>(
      `WITH mine AS (
         SELECT DISTINCT ip, "userAgent" FROM sessions
          WHERE "userId" = $1 AND "lastUsedAt" > $2 AND ip IS NOT NULL
       )
       SELECT COUNT(DISTINCT s."userId")::int AS ip,
              COUNT(DISTINCT s."userId") FILTER (WHERE s."userAgent" = m."userAgent")::int AS device
         FROM sessions s JOIN mine m ON m.ip = s.ip
        WHERE s."lastUsedAt" > $2`,
      [userId, since],
    );
    return row;
  }

  /** Une panne du fournisseur ne bloque pas les paiements, mais laisse une trace. */
  private async isSanctioned({ id, firstName, lastName }: User): Promise<boolean> {
    try {
      return await this.sanctions.isListed({ userId: id, fullName: `${firstName} ${lastName}` });
    } catch (error) {
      this.logger.error(`Listes de sanctions indisponibles pour ${id} : ${String(error)}`);
      return false;
    }
  }
}
