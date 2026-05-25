import { Injectable, UnauthorizedException, BadRequestException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { eq, and, isNull, gt, desc } from 'drizzle-orm';
import { db, users, otpCodes, refreshTokens } from '@carpool/db';
import { OtpService } from './otp.service';
import { RefreshTokenService } from './refresh-token.service';
import { NotificationsService } from '../notifications/notifications.service';
import parsePhoneNumberFromString from 'libphonenumber-js';

// AOF target markets + Europe diaspora (phase 1 dev-friendly list).
const ALLOWED_COUNTRIES = [
  'SN', 'CI', 'BJ', 'TG', 'GH', 'BF', 'ML', 'NE', // AOF
  'FR', 'BE', 'ES', 'IT', 'DE', 'PT', 'NL', 'GB', 'CH', // Europe diaspora
] as const;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly otp: OtpService,
    private readonly refreshSvc: RefreshTokenService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly notif: NotificationsService,
  ) {}

  normalizePhone(raw: string): string {
    const parsed = parsePhoneNumberFromString(raw);
    if (!parsed || !parsed.isValid()) throw new BadRequestException('invalid_phone');
    if (!parsed.country || !ALLOWED_COUNTRIES.includes(parsed.country as any)) {
      throw new BadRequestException('country_not_supported');
    }
    return parsed.number;
  }

  async requestOtp(rawPhone: string): Promise<{ ok: true; expiresIn: number }> {
    const phone = this.normalizePhone(rawPhone);
    const code = this.otp.generateCode();
    const codeHash = await this.otp.hashCode(code);
    const expiresAt = new Date(Date.now() + 5 * 60_000);

    await db.insert(otpCodes).values({ phone, codeHash, expiresAt });

    if (process.env.NODE_ENV !== 'production') {
      this.logger.warn(`DEV OTP for ${phone}: ${code}`);
    }

    await this.notif.dispatch({ type: 'otp', phone, locale: 'fr', code });

    return { ok: true, expiresIn: 300 };
  }

  async verifyOtp(rawPhone: string, code: string) {
    const phone = this.normalizePhone(rawPhone);
    const now = new Date();

    const [latest] = await db
      .select()
      .from(otpCodes)
      .where(and(eq(otpCodes.phone, phone), isNull(otpCodes.consumedAt), gt(otpCodes.expiresAt, now)))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (!latest) throw new UnauthorizedException('invalid_or_expired');
    if (latest.attempts >= 5) throw new UnauthorizedException('too_many_attempts');

    await db.update(otpCodes).set({ attempts: latest.attempts + 1 }).where(eq(otpCodes.id, latest.id));

    const valid = await this.otp.verifyCode(code, latest.codeHash);
    if (!valid) throw new UnauthorizedException('invalid_or_expired');

    await db.update(otpCodes).set({ consumedAt: now }).where(eq(otpCodes.id, latest.id));

    let [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
    const isNewUser = !user;
    if (!user) {
      [user] = await db.insert(users).values({ phone }).returning();
    }

    return this.issueTokens(user.id, isNewUser, user);
  }

  async refresh(rawRefreshToken: string) {
    const hash = this.refreshSvc.hash(rawRefreshToken);
    const now = new Date();

    const [stored] = await db
      .select()
      .from(refreshTokens)
      .where(and(eq(refreshTokens.tokenHash, hash), isNull(refreshTokens.revokedAt), gt(refreshTokens.expiresAt, now)))
      .limit(1);

    if (!stored) {
      // Possible token theft: a revoked/expired token was reused.
      // Best-effort: try to find ANY token with this hash (revoked too) → revoke all user's tokens.
      const [maybeRevoked] = await db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, hash)).limit(1);
      if (maybeRevoked) {
        await db.update(refreshTokens).set({ revokedAt: now }).where(eq(refreshTokens.userId, maybeRevoked.userId));
      }
      throw new UnauthorizedException('invalid_refresh');
    }

    // Rotate: revoke the old, issue new pair
    await db.update(refreshTokens).set({ revokedAt: now }).where(eq(refreshTokens.id, stored.id));
    const [user] = await db.select().from(users).where(eq(users.id, stored.userId)).limit(1);
    return this.issueTokens(user.id, false, user);
  }

  async logout(userId: string) {
    await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, userId));
    return { ok: true };
  }

  private async issueTokens(userId: string, isNewUser: boolean, user: any) {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, role: 'user' },
      { secret: this.config.get<string>('JWT_ACCESS_SECRET'), expiresIn: this.config.get<number>('JWT_ACCESS_TTL') },
    );
    const refreshToken = this.refreshSvc.generate();
    const tokenHash = this.refreshSvc.hash(refreshToken);
    const expiresAt = new Date(Date.now() + (this.config.get<number>('JWT_REFRESH_TTL')! * 1000));
    await db.insert(refreshTokens).values({ userId, tokenHash, expiresAt });
    return { accessToken, refreshToken, user, isNewUser };
  }
}
