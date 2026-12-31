import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { IsNull, Not, Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { unauthorized } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { Session, SessionRevocationReason } from './entities/session.entity';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface AccessPayload {
  sub: string;
  sid: string;
}

const ACCESS_AUDIENCE = 'access';
const STAFF_ROLES = [UserRole.Admin, UserRole.Support];
const sessionExpired = () =>
  unauthorized('SESSION_EXPIRED', 'Votre session a expiré. Veuillez vous reconnecter.');

@Injectable()
export class SessionService {
  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly settings: SettingsService,
    private readonly securityEvents: SecurityEventsService,
    private readonly config: ConfigService,
  ) {}

  async open(
    user: User,
    client: ClientContext,
    { mfa = false, now = new Date() } = {},
  ): Promise<AuthTokens> {
    const secret = randomBytes(32).toString('base64url');
    const session = await this.sessions.save(
      this.sessions.create({
        userId: user.id,
        refreshTokenHash: sha256(secret),
        ip: client.ip,
        userAgent: client.userAgent,
        lastUsedAt: now,
        expiresAt: this.refreshExpiry(now),
        mfaAt: mfa ? now : null,
      }),
    );
    return this.tokensFor(session, secret);
  }

  async rotate(refreshToken: string, client: ClientContext, now = new Date()): Promise<AuthTokens> {
    const [sessionId, secret] = refreshToken.split('.');
    const session = sessionId && secret ? await this.findLive(sessionId, now) : null;
    if (!session) throw sessionExpired();

    if (!sameHash(session.refreshTokenHash, sha256(secret))) {
      return this.rejectReuse(session, client);
    }

    const user = await this.users.findById(session.userId);
    if (user?.status !== UserStatus.Active) throw sessionExpired();

    const nextSecret = randomBytes(32).toString('base64url');
    const { affected } = await this.sessions.update(
      { id: session.id, refreshTokenHash: session.refreshTokenHash, revokedAt: IsNull() },
      {
        refreshTokenHash: sha256(nextSecret),
        lastUsedAt: now,
        expiresAt: this.refreshExpiry(now),
        ip: client.ip,
        userAgent: client.userAgent,
      },
    );
    if (affected !== 1) return this.rejectReuse(session, client);
    return this.tokensFor(session, nextSecret);
  }

  /** Un refresh token déjà tourné est présenté à nouveau : il a pu être volé, la session tombe. */
  private async rejectReuse(session: Session, client: ClientContext): Promise<never> {
    await this.revoke(session.id, SessionRevocationReason.RefreshReuse);
    await this.securityEvents.record({
      type: SecurityEventType.RefreshTokenReused,
      userId: session.userId,
      client,
      result: 'FAILURE',
    });
    throw sessionExpired();
  }

  async authenticate(accessToken: string, now = new Date()): Promise<AuthUser> {
    let payload: AccessPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessPayload>(accessToken, {
        audience: ACCESS_AUDIENCE,
      });
    } catch {
      throw sessionExpired();
    }
    const session = await this.findLive(payload.sid, now);
    const user = session ? await this.users.findById(payload.sub) : null;
    if (!session || user?.status !== UserStatus.Active) throw sessionExpired();
    return { id: user.id, sessionId: session.id, ...this.rolesOf(user, session) };
  }

  /** Sans second facteur, un membre de l'équipe n'a que ses droits de locataire ou de propriétaire. */
  private rolesOf(user: User, session: Session): Pick<AuthUser, 'roles' | 'mfaMissing'> {
    const isStaff = user.roles.some((role) => STAFF_ROLES.includes(role));
    if (!isStaff || session.mfaAt || !this.config.get<boolean>('STAFF_MFA_REQUIRED', true)) {
      return { roles: user.roles };
    }
    return { roles: user.roles.filter((role) => !STAFF_ROLES.includes(role)), mfaMissing: true };
  }

  async revoke(sessionId: string, reason: SessionRevocationReason): Promise<void> {
    await this.sessions.update(
      { id: sessionId, revokedAt: IsNull() },
      { revokedAt: new Date(), revocationReason: reason },
    );
  }

  async revokeAll(
    userId: string,
    reason: SessionRevocationReason,
    exceptSessionId?: string,
  ): Promise<void> {
    await this.sessions.update(
      {
        userId,
        revokedAt: IsNull(),
        ...(exceptSessionId ? { id: Not(exceptSessionId) } : {}),
      },
      { revokedAt: new Date(), revocationReason: reason },
    );
  }

  private async findLive(sessionId: string, now: Date): Promise<Session | null> {
    const session = await this.sessions
      .findOneBy({ id: sessionId, revokedAt: IsNull() })
      .catch(() => null);
    return session && session.expiresAt > now ? session : null;
  }

  private async tokensFor(session: Session, secret: string): Promise<AuthTokens> {
    const accessToken = await this.jwt.signAsync(
      { sub: session.userId, sid: session.id } satisfies AccessPayload,
      {
        audience: ACCESS_AUDIENCE,
        expiresIn: `${this.settings.get('auth.accessTokenMinutes')}m`,
      },
    );
    return { accessToken, refreshToken: `${session.id}.${secret}` };
  }

  private refreshExpiry(now: Date): Date {
    return new Date(now.getTime() + this.settings.get('auth.refreshTokenDays') * 86_400_000);
  }
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function sameHash(a: string, b: string): boolean {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
