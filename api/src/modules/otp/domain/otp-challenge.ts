import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export type OtpStatus = 'PENDING' | 'USED' | 'EXPIRED' | 'INVALIDATED';

export enum OtpVerification {
  Valid = 'VALID',
  Invalid = 'INVALID',
  Expired = 'EXPIRED',
  Used = 'USED',
  TooManyAttempts = 'TOO_MANY_ATTEMPTS',
}

export interface OtpSnapshot {
  codeHash: string;
  salt: string;
  issuedAt: Date;
  expiresAt: Date;
  attempts: number;
  maxAttempts: number;
  status: OtpStatus;
}

interface IssueParams {
  code: string;
  issuedAt: Date;
  ttlMinutes: number;
  maxAttempts: number;
}

export class OtpChallenge {
  private constructor(private state: OtpSnapshot) {}

  static generateCode(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  static issue({ code, issuedAt, ttlMinutes, maxAttempts }: IssueParams): OtpChallenge {
    const salt = randomBytes(16).toString('hex');
    return new OtpChallenge({
      codeHash: hashCode(code, salt),
      salt,
      issuedAt,
      expiresAt: new Date(issuedAt.getTime() + ttlMinutes * 60_000),
      attempts: 0,
      maxAttempts,
      status: 'PENDING',
    });
  }

  static restore(snapshot: OtpSnapshot): OtpChallenge {
    return new OtpChallenge({ ...snapshot });
  }

  snapshot(): OtpSnapshot {
    return { ...this.state };
  }

  verify(code: string, now: Date): OtpVerification {
    const blocked = this.blockingOutcome(now);
    if (blocked) return blocked;

    if (matches(code, this.state)) {
      this.state.status = 'USED';
      return OtpVerification.Valid;
    }
    this.state.attempts += 1;
    if (this.state.attempts >= this.state.maxAttempts) {
      this.state.status = 'INVALIDATED';
      return OtpVerification.TooManyAttempts;
    }
    return OtpVerification.Invalid;
  }

  private blockingOutcome(now: Date): OtpVerification | null {
    switch (this.state.status) {
      case 'USED':
        return OtpVerification.Used;
      case 'INVALIDATED':
        return OtpVerification.TooManyAttempts;
      case 'EXPIRED':
        return OtpVerification.Expired;
    }
    if (now >= this.state.expiresAt) {
      this.state.status = 'EXPIRED';
      return OtpVerification.Expired;
    }
    return null;
  }
}

function hashCode(code: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${code}`).digest('hex');
}

function matches(code: string, state: OtpSnapshot): boolean {
  const candidate = Buffer.from(hashCode(code, state.salt), 'hex');
  const expected = Buffer.from(state.codeHash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}
