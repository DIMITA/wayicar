import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentsCoreModule } from '../payments/payments-core.module';
import { User } from '../users/entities/user.entity';
import { CouponsService } from './coupons.service';
import { Coupon, CouponRedemption } from './entities/coupon.entity';
import { Referral, ReferralCode } from './entities/referral.entity';
import { ReferralFactsService } from './referral-facts.service';
import { AdminReferralsController, MeReferralsController } from './referrals.controller';
import { ReferralsService } from './referrals.service';

/** Parrainage et coupons (WF-37). Le balayage des paiements appelle `settleDue`. */
@Module({
  imports: [
    TypeOrmModule.forFeature([Referral, ReferralCode, Coupon, CouponRedemption, User]),
    PaymentsCoreModule,
  ],
  controllers: [MeReferralsController, AdminReferralsController],
  providers: [ReferralsService, CouponsService, ReferralFactsService],
  exports: [ReferralsService],
})
export class ReferralsModule {}
