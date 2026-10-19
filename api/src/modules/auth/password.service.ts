import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import { DomainError } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import {
  checkPassword,
  PASSWORD_VIOLATION_MESSAGES,
  PasswordOwnerIdentity,
} from './domain/password-policy';

@Injectable()
export class PasswordService {
  constructor(private readonly settings: SettingsService) {}

  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  verify(hash: string, password: string): Promise<boolean> {
    return argon2.verify(hash, password);
  }

  assertStrong(password: string, identity: PasswordOwnerIdentity): void {
    const minLength = this.settings.get('auth.passwordMinLength');
    const violations = checkPassword(password, identity, minLength);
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
