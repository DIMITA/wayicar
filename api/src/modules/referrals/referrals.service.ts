import { randomInt } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, MoreThan, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { isUniqueViolation } from '../../common/errors/unique-violation';
import { SettingsService } from '../../settings/settings.service';
import { WalletCreditsService } from '../payments/wallet/wallet-credits.service';
import { KycStatus, User, UserStatus } from '../users/entities/user.entity';
import { nextReferralStatus, normalizeCode, ReferralStatus, rewardsFor } from './domain/referral';
import { Referral, ReferralCode } from './entities/referral.entity';
import { ReferralFactsService } from './referral-facts.service';
import {
  referralAlreadyUsed,
  referralCodeUnknown,
  referralNotFound,
  referralNotInReview,
  referralSelf,
  referralTooLate,
} from './referrals.errors';

const DAY_MS = 86_400_000;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const newCode = () =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Parrainage (WF-37) : code personnel, rattachement unique, récompense après la première location. */
@Injectable()
export class ReferralsService {
  private readonly logger = new Logger('Referrals');

  constructor(
    @InjectRepository(Referral) private readonly referrals: Repository<Referral>,
    @InjectRepository(ReferralCode) private readonly codes: Repository<ReferralCode>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly facts: ReferralFactsService,
    private readonly credits: WalletCreditsService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async overview(userId: string) {
    const [code, attribution, sponsored] = await Promise.all([
      this.codeOf(userId),
      this.referrals.findOneBy({ refereeId: userId }),
      this.referrals.find({
        where: { referrerId: userId },
        relations: { referee: true },
        order: { createdAt: 'DESC' },
      }),
    ]);
    return {
      code,
      rewards: {
        referrer: this.settings.get('referrals.referrerReward'),
        referee: this.settings.get('referrals.refereeReward'),
        validityDays: this.settings.get('referrals.rewardValidityDays'),
      },
      canClaim: !attribution && (await this.canClaim(userId)),
      attribution: attribution && {
        status: publicStatus(attribution.status),
        amount: attribution.refereeAmount,
        expiresAt: attribution.expiresAt,
      },
      earned: sponsored.reduce((sum, { referrerRewarded }) => sum + (referrerRewarded ?? 0), 0),
      referrals: sponsored.map((referral) => ({
        id: referral.id,
        firstName: referral.referee!.firstName,
        status: publicStatus(referral.status),
        amount: referral.referrerRewarded ?? referral.referrerAmount,
        createdAt: referral.createdAt,
        expiresAt: referral.expiresAt,
      })),
    };
  }

  async claim(userId: string, rawCode: string): Promise<void> {
    const owner = await this.codes.findOne({
      where: { code: normalizeCode(rawCode) },
      relations: { user: true },
    });
    if (owner?.user?.status !== UserStatus.Active) throw referralCodeUnknown();
    if (owner.userId === userId) throw referralSelf();
    if (await this.referrals.existsBy({ refereeId: userId })) throw referralAlreadyUsed();
    if (!(await this.canClaim(userId))) throw referralTooLate();
    // Deux comptes ne peuvent pas se parrainer l'un l'autre.
    if (await this.referrals.existsBy({ referrerId: userId, refereeId: owner.userId })) {
      throw referralSelf();
    }
    const expiresAt = new Date(
      this.clock.now().getTime() + this.settings.get('referrals.expiryDays') * DAY_MS,
    );
    try {
      await this.referrals.insert({
        referrerId: owner.userId,
        refereeId: userId,
        referrerAmount: this.settings.get('referrals.referrerReward'),
        refereeAmount: this.settings.get('referrals.refereeReward'),
        expiresAt,
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw referralAlreadyUsed();
      throw error;
    }
  }

  /** Balayage : récompense, met en revue ou fait expirer. Un échec n'arrête pas les autres. */
  async settleDue(): Promise<number> {
    const pending = await this.referrals.find({
      where: { status: ReferralStatus.Pending },
      relations: { referrer: true, referee: true },
    });
    let rewarded = 0;
    for (const referral of pending) {
      try {
        if (await this.settle(referral)) rewarded += 1;
      } catch (error) {
        this.logger.error(`Parrainage ${referral.id} : ${String(error)}`);
      }
    }
    return rewarded;
  }

  async list(status: ReferralStatus, page: number, pageSize: number) {
    const [items, total] = await this.referrals.findAndCount({
      where: { status },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async decide(actorId: string, id: string, approve: boolean, reason: string): Promise<Referral> {
    const referral = await this.referrals.findOneBy({ id });
    if (!referral) throw referralNotFound();
    const decision = { decidedBy: actorId, decisionReason: reason };
    const done = approve
      ? await this.reward(referral, ReferralStatus.Review, decision)
      : await this.close(referral, ReferralStatus.Review, ReferralStatus.Rejected, decision);
    if (!done) throw referralNotInReview();
    return this.referrals.findOneByOrFail({ id });
  }

  private async settle(referral: Referral): Promise<boolean> {
    const { referrer, referee, referrerId, refereeId } = referral;
    const active = [referrer!, referee!].every(({ status }) => status === UserStatus.Active);
    const bookingId = active ? await this.facts.firstCompletedBooking(refereeId, referrerId) : null;
    const next = nextReferralStatus({
      now: this.clock.now(),
      expiresAt: referral.expiresAt,
      refereeVerified: referee!.kycStatus === KycStatus.Verified,
      qualifyingBookingId: bookingId,
      sharedDevice: bookingId !== null && (await this.facts.shareDevice(referrerId, refereeId)),
    });
    if (next === ReferralStatus.Pending) return false;
    if (next === ReferralStatus.Rewarded) {
      return this.reward(referral, ReferralStatus.Pending, { bookingId });
    }
    await this.close(referral, ReferralStatus.Pending, next, { bookingId });
    return false;
  }

  private async reward(
    referral: Referral,
    from: ReferralStatus,
    changes: Partial<Referral>,
  ): Promise<boolean> {
    const granted = await this.referrals.manager.transaction(async (manager) => {
      // Le verrou sur le parrain sérialise le décompte de son plafond annuel.
      await manager.query('SELECT 1 FROM referral_codes WHERE "userId" = $1 FOR UPDATE', [
        referral.referrerId,
      ]);
      const rewards = rewardsFor(
        referral,
        await this.rewardedThisYear(manager, referral.referrerId),
        this.settings.get('referrals.maxRewardsPerYear'),
      );
      const closed = await this.close(
        referral,
        from,
        ReferralStatus.Rewarded,
        { ...changes, referrerRewarded: rewards.referrer },
        manager,
      );
      if (!closed) return null;
      const validityDays = this.settings.get('referrals.rewardValidityDays');
      const grant = (role: string, userId: string, amount: number, reason: string) =>
        amount > 0
          ? this.credits.grant(manager, {
              key: `REFERRAL:${referral.id}:${role}`,
              userId,
              amount,
              reason,
              validityDays,
            })
          : null;
      return [
        await grant('REFERRER', referral.referrerId, rewards.referrer, 'parrainage d’un proche'),
        await grant(
          'REFEREE',
          referral.refereeId,
          rewards.referee,
          'bienvenue, vous êtes parrainé',
        ),
      ];
    });
    for (const credit of granted ?? []) if (credit) await this.credits.granted(credit);
    return granted !== null;
  }

  private async close(
    { id }: Referral,
    from: ReferralStatus,
    status: ReferralStatus,
    changes: Partial<Referral>,
    manager: EntityManager = this.referrals.manager,
  ): Promise<boolean> {
    const closedAt = status === ReferralStatus.Review ? null : this.clock.now();
    const { affected } = await manager.update(
      Referral,
      { id, status: from },
      { ...changes, status, closedAt },
    );
    return affected === 1;
  }

  private rewardedThisYear(manager: EntityManager, referrerId: string): Promise<number> {
    const yearAgo = new Date(this.clock.now().getTime() - 365 * DAY_MS);
    return manager.countBy(Referral, {
      referrerId,
      status: ReferralStatus.Rewarded,
      closedAt: MoreThan(yearAgo),
    });
  }

  private async canClaim(userId: string): Promise<boolean> {
    const { createdAt } = await this.users.findOneByOrFail({ id: userId });
    const age = this.clock.now().getTime() - createdAt.getTime();
    if (age > this.settings.get('referrals.claimDays') * DAY_MS) return false;
    return !(await this.facts.hasCompletedBooking(userId));
  }

  private async codeOf(userId: string): Promise<string> {
    const existing = await this.codes.findOneBy({ userId });
    if (existing) return existing.code;
    // Course entre deux appareils, ou code déjà pris : la relecture tranche, sinon nouveau tirage.
    await this.codes
      .createQueryBuilder()
      .insert()
      .values({ userId, code: newCode() })
      .orIgnore()
      .execute();
    return this.codeOf(userId);
  }
}

/** Le contrôle en cours n'est pas annoncé : il ne vaut pas accusation. */
const publicStatus = (status: ReferralStatus) =>
  status === ReferralStatus.Review ? ReferralStatus.Pending : status;
