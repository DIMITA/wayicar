import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { isUniqueViolation } from '../../common/errors/unique-violation';
import { SettingsService } from '../../settings/settings.service';
import { WalletCreditsService } from '../payments/wallet/wallet-credits.service';
import { normalizeCode } from './domain/referral';
import { Coupon, CouponRedemption, CouponStatus } from './entities/coupon.entity';
import { ReferralFactsService } from './referral-facts.service';
import {
  couponAlreadyUsed,
  couponCodeTaken,
  couponExhausted,
  couponNewUsersOnly,
  couponNotFound,
  couponNotPending,
  couponSamePerson,
  couponUnknown,
} from './referrals.errors';

export interface CouponRequest {
  code: string;
  label: string;
  amount: number;
  maxRedemptions: number;
  expiresAt: string;
  newUsersOnly?: boolean;
  creditValidityDays?: number;
}

/** Coupons (WF-37) : créés par un administrateur, validés par un autre, échangés contre un avoir. */
@Injectable()
export class CouponsService {
  constructor(
    @InjectRepository(Coupon) private readonly coupons: Repository<Coupon>,
    private readonly facts: ReferralFactsService,
    private readonly credits: WalletCreditsService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async redeem(userId: string, rawCode: string) {
    const coupon = await this.coupons.findOneBy({ code: normalizeCode(rawCode) });
    if (coupon?.status !== CouponStatus.Active || coupon.expiresAt <= this.clock.now()) {
      throw couponUnknown();
    }
    if (coupon.newUsersOnly && (await this.facts.hasCompletedBooking(userId))) {
      throw couponNewUsersOnly();
    }
    const credit = await this.coupons.manager.transaction(async (manager) => {
      try {
        await manager.insert(CouponRedemption, { couponId: coupon.id, userId });
      } catch (error) {
        if (isUniqueViolation(error)) throw couponAlreadyUsed();
        throw error;
      }
      // Décompte atomique : le budget validé n'est jamais dépassé.
      const { affected } = await manager
        .createQueryBuilder()
        .update(Coupon)
        .set({ redemptions: () => 'redemptions + 1' })
        .where(`id = :id AND status = :active AND redemptions < "maxRedemptions"`, {
          id: coupon.id,
          active: CouponStatus.Active,
        })
        .execute();
      if (affected !== 1) throw couponExhausted();
      return this.credits.grant(manager, {
        key: `COUPON:${coupon.id}:${userId}`,
        userId,
        amount: coupon.amount,
        reason: coupon.label,
        validityDays: coupon.creditValidityDays,
      });
    });
    if (!credit) throw couponAlreadyUsed();
    await this.credits.granted(credit);
    const { amount, reason, expiresAt } = credit;
    return { amount, reason, expiresAt };
  }

  async create(actorId: string, request: CouponRequest): Promise<Coupon> {
    try {
      return await this.coupons.save(
        this.coupons.create({
          ...request,
          code: normalizeCode(request.code),
          expiresAt: new Date(request.expiresAt),
          creditValidityDays:
            request.creditValidityDays ?? this.settings.get('wallet.creditValidityDays'),
          createdBy: actorId,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw couponCodeTaken();
      throw error;
    }
  }

  async approve(actorId: string, id: string): Promise<Coupon> {
    const { createdBy } = await this.get(id);
    if (createdBy === actorId) throw couponSamePerson();
    const { affected } = await this.coupons.update(
      { id, status: CouponStatus.Pending },
      { status: CouponStatus.Active, approvedBy: actorId },
    );
    if (affected !== 1) throw couponNotPending();
    return this.get(id);
  }

  /** Les avoirs déjà obtenus restent acquis. */
  async disable(id: string): Promise<Coupon> {
    await this.get(id);
    await this.coupons.update({ id }, { status: CouponStatus.Disabled });
    return this.get(id);
  }

  async list(page: number, pageSize: number) {
    const [items, total] = await this.coupons.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  private async get(id: string): Promise<Coupon> {
    const coupon = await this.coupons.findOneBy({ id });
    if (!coupon) throw couponNotFound();
    return coupon;
  }
}
