import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { DomainError } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { loadCommonPasswords } from './domain/common-passwords';
import {
  checkPassword,
  PASSWORD_VIOLATION_MESSAGES,
  PasswordOwnerIdentity,
} from './domain/password-policy';

@Injectable()
export class PasswordService {
  private readonly commonPasswords = loadCommonPasswords();
  private dummy?: Promise<string>;

  constructor(private readonly settings: SettingsService) {}

  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  /** Sans empreinte (compte inconnu), calcule tout de même une vérification : même temps de réponse. */
  async verify(hash: string | null, password: string): Promise<boolean> {
    if (hash) return argon2.verify(hash, password);
    await argon2.verify(await this.dummyHash(), password);
    return false;
  }

  private dummyHash(): Promise<string> {
    this.dummy ??= this.hash(randomBytes(32).toString('base64url'));
    return this.dummy;
  }

  assertStrong(password: string, identity: PasswordOwnerIdentity): void {
    const minLength = this.settings.get('auth.passwordMinLength');
    const violations = checkPassword(password, identity, minLength, this.commonPasswords);
    if (violations.length === 0) return;
    const reasons = violations.map((violation) =>
      violation === 'MIN_LENGTH'
        ? `Utilisez au moins ${minLength} caractères.`
        : PASSWORD_VIOLATION_MESSAGES[violation],
    );
    throw new DomainError(
      'PASSWORD_WEAK',
      `Le mot de passe ne respecte pas les critères de sécurité requis. ${reasons.join(' ')}`,
      400,
      { violations },
    );
  }
}
