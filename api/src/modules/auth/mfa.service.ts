import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { sha256Hex } from '../../common/crypto/sha256';
import { matchingStep, otpauthUri, toBase32 } from '../../common/crypto/totp';
import { conflict, DomainError, forbidden, unauthorized } from '../../common/errors/domain-error';
import {
  decryptFile,
  encryptFile,
  parseEncryptionKey,
} from '../../storage/private-file-encryption';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { UserRole } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { UserMfa } from './entities/user-mfa.entity';
import { Session } from './entities/session.entity';

const SECRET_BYTES = 20;
const RECOVERY_CODES = 8;
const codeInvalid = () => new DomainError('MFA_CODE_INVALID', 'Code de sécurité incorrect.');

/** Double authentification par application de codes (MFC-13A). Obligatoire pour l'équipe en production. */
@Injectable()
export class MfaService {
  private readonly key: Buffer;

  constructor(
    @InjectRepository(UserMfa) private readonly factors: Repository<UserMfa>,
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    private readonly users: UsersService,
    private readonly securityEvents: SecurityEventsService,
    config: ConfigService,
  ) {
    this.key = parseEncryptionKey(config.getOrThrow<string>('PRIVATE_STORAGE_KEY'));
  }

  async status(userId: string) {
    const factor = await this.enabled(userId);
    return {
      enabled: !!factor,
      enabledAt: factor?.enabledAt ?? null,
      recoveryCodesLeft: factor?.recoveryHashes.length ?? 0,
    };
  }

  /** Le secret n'est montré qu'ici ; il ne sert qu'une fois confirmé par un premier code. */
  async start(userId: string) {
    if (await this.enabled(userId)) {
      throw conflict('MFA_ALREADY_ENABLED', 'La double authentification est déjà active.');
    }
    const { email, roles } = await this.users.getById(userId);
    if (!roles.some((role) => role === UserRole.Admin || role === UserRole.Support)) {
      throw forbidden('MFA_STAFF_ONLY', 'La double authentification est réservée à l’équipe.');
    }
    const secret = randomBytes(SECRET_BYTES);
    await this.factors.save({
      userId,
      secretEncrypted: encryptFile(secret, this.key).toString('base64'),
      enabledAt: null,
      lastStep: null,
      recoveryHashes: [],
    });
    return { secret: toBase32(secret), otpauthUri: otpauthUri(secret, email) };
  }

  async confirm(userId: string, sessionId: string, code: string, client: ClientContext) {
    const factor = await this.factors.findOneBy({ userId });
    if (!factor || factor.enabledAt) {
      throw conflict('MFA_NOT_STARTED', 'Commencez par ajouter Wayicar à votre application.');
    }
    if (!(await this.useCode(factor, code))) throw codeInvalid();
    const recoveryCodes = Array.from({ length: RECOVERY_CODES }, () =>
      randomBytes(5).toString('hex'),
    );
    await this.factors.update(
      { userId },
      { enabledAt: new Date(), recoveryHashes: recoveryCodes.map((value) => sha256Hex(value)) },
    );
    await this.sessions.update({ id: sessionId }, { mfaAt: new Date() });
    await this.record(SecurityEventType.MfaEnabled, userId, client);
    return { recoveryCodes };
  }

  async disable(userId: string, code: string, client: ClientContext): Promise<void> {
    const factor = await this.enabled(userId);
    if (!factor || !(await this.accept(factor, code))) throw codeInvalid();
    await this.remove(userId);
    await this.record(SecurityEventType.MfaDisabled, userId, client);
  }

  /** Remise à zéro par l'administration : téléphone et codes de secours perdus. */
  async reset(userId: string): Promise<boolean> {
    return this.remove(userId);
  }

  private async remove(userId: string): Promise<boolean> {
    await this.sessions.update({ userId }, { mfaAt: null });
    return !!(await this.factors.delete({ userId })).affected;
  }

  /** Appelé après le mot de passe ou le code SMS. true : second facteur vérifié. */
  async challenge(userId: string, code: string | undefined, client: ClientContext) {
    const factor = await this.enabled(userId);
    if (!factor) return false;
    if (!code) {
      throw unauthorized('MFA_REQUIRED', 'Saisissez le code de votre application de sécurité.');
    }
    if (await this.accept(factor, code)) return true;
    await this.record(SecurityEventType.MfaFailed, userId, client, 'FAILURE');
    throw unauthorized('MFA_CODE_INVALID', 'Code de sécurité incorrect.');
  }

  private async enabled(userId: string): Promise<UserMfa | null> {
    const factor = await this.factors.findOneBy({ userId });
    return factor?.enabledAt ? factor : null;
  }

  private async accept(factor: UserMfa, code: string): Promise<boolean> {
    return (await this.useCode(factor, code)) || this.useRecoveryCode(factor, code);
  }

  /** L'avancée de `lastStep` est conditionnelle : deux connexions ne partagent pas un code. */
  private async useCode(factor: UserMfa, code: string): Promise<boolean> {
    const secret = decryptFile(Buffer.from(factor.secretEncrypted, 'base64'), this.key);
    const last = factor.lastStep === null ? null : Number(factor.lastStep);
    const step = matchingStep(secret, code, new Date(), last);
    if (step === null) return false;
    const { affected } = await this.factors
      .createQueryBuilder()
      .update()
      .set({ lastStep: String(step) })
      .where('"userId" = :userId AND ("lastStep" IS NULL OR "lastStep" < :step)', {
        userId: factor.userId,
        step,
      })
      .execute();
    return affected === 1;
  }

  private async useRecoveryCode({ userId }: UserMfa, code: string): Promise<boolean> {
    const hash = sha256Hex(code.trim().toLowerCase());
    const { affected } = await this.factors
      .createQueryBuilder()
      .update()
      .set({ recoveryHashes: () => `"recoveryHashes" - '${hash}'` })
      .where(`"userId" = :userId AND "recoveryHashes" @> :hash::jsonb`, {
        userId,
        hash: JSON.stringify([hash]),
      })
      .execute();
    return affected === 1;
  }

  private record(
    type: SecurityEventType,
    userId: string,
    client: ClientContext,
    result: 'SUCCESS' | 'FAILURE' = 'SUCCESS',
  ) {
    return this.securityEvents.record({ type, userId, client, result });
  }
}
