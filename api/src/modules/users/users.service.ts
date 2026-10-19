import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Not, Repository } from 'typeorm';
import { notFound } from '../../common/errors/domain-error';
import { normalizePhone } from '../../common/phone/phone-number';
import { SettingsService } from '../../settings/settings.service';
import { DEFAULT_PREFERENCES, UserPreferences } from './entities/user-preferences.entity';
import { User, UserStatus } from './entities/user.entity';

export type NewUser = Pick<
  User,
  'phone' | 'email' | 'passwordHash' | 'firstName' | 'lastName' | 'roles' | 'termsVersion'
>;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(UserPreferences)
    private readonly preferences: Repository<UserPreferences>,
    private readonly settings: SettingsService,
  ) {}

  async create(data: NewUser, now = new Date()): Promise<User> {
    return this.users.manager.transaction(async (manager) => {
      const user = await manager.save(
        manager.create(User, {
          ...data,
          phoneVerifiedAt: now,
          passwordChangedAt: now,
          termsAcceptedAt: now,
        }),
      );
      await manager.save(
        manager.create(UserPreferences, {
          userId: user.id,
          ...DEFAULT_PREFERENCES,
        }),
      );
      return user;
    });
  }

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  async getById(id: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) throw notFound('USER_NOT_FOUND', 'Utilisateur introuvable.');
    return user;
  }

  findLiveByPhone(phone: string): Promise<User | null> {
    return this.users.findOneBy({ phone, status: Not(UserStatus.Deleted) });
  }

  findLiveByEmail(email: string): Promise<User | null> {
    return this.users.findOneBy({
      email: email.trim(),
      status: Not(UserStatus.Deleted),
    });
  }

  /** Identifiant de connexion : e-mail ou téléphone international. */
  findLiveByIdentifier(identifier: string): Promise<User | null> {
    if (identifier.includes('@')) return this.findLiveByEmail(identifier);
    const phone = this.normalizePhone(identifier);
    return phone ? this.findLiveByPhone(phone) : Promise.resolve(null);
  }

  normalizePhone(raw: string): string | null {
    return normalizePhone(raw, this.settings.get('auth.allowedPhoneCountries'));
  }

  async update(id: string, changes: Partial<User>): Promise<User> {
    await this.users.update(id, changes);
    return this.getById(id);
  }

  /** Lit et modifie l'utilisateur sous verrou de ligne : les mises à jour concurrentes s'enchaînent. */
  async updateLocked(
    id: string,
    change: (current: User) => Partial<User>,
  ): Promise<{ previous: User; current: User }> {
    return this.users.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const previous = await users.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!previous) throw notFound('USER_NOT_FOUND', 'Utilisateur introuvable.');
      await users.update(id, change(previous));
      return { previous, current: await users.findOneByOrFail({ id }) };
    });
  }

  /** Renvoie true si la suspension était bien échue et vient d'être levée. */
  async liftExpiredSuspension(id: string, now: Date): Promise<boolean> {
    const { affected } = await this.users.update(
      { id, status: UserStatus.Suspended, suspendedUntil: LessThanOrEqual(now) },
      { status: UserStatus.Active, statusReason: null, suspendedUntil: null },
    );
    return affected === 1;
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    return this.preferences.findOneByOrFail({ userId });
  }

  async savePreferences(
    userId: string,
    changes: Partial<UserPreferences>,
  ): Promise<UserPreferences> {
    await this.preferences.update(userId, changes);
    return this.getPreferences(userId);
  }
}
