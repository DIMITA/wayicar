import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { UserRole } from '../users/entities/user.entity';
import { PageQueryDto } from '../payments/payments.dto';
import { CouponsService } from './coupons.service';
import { ReferralStatus } from './domain/referral';
import {
  ReferralCodeDto,
  CreateCouponDto,
  ReferralDecisionDto,
  ReferralQueryDto,
} from './referrals.dto';
import { ReferralsService } from './referrals.service';
import { Feature } from '../../settings/feature.guard';

/** Freine la recherche de codes par essais successifs. */
const CODE_ATTEMPTS = { default: { ttl: 60_000, limit: 5 } };

@Controller('me')
export class MeReferralsController {
  constructor(
    private readonly referrals: ReferralsService,
    private readonly coupons: CouponsService,
  ) {}

  @Get('referral')
  overview(@CurrentUser() user: AuthUser) {
    return this.referrals.overview(user.id);
  }

  @Post('referral/claim')
  @Feature('features.referrals')
  @Throttle(CODE_ATTEMPTS)
  @HttpCode(HttpStatus.OK)
  async claim(@CurrentUser() user: AuthUser, @Body() { code }: ReferralCodeDto) {
    await this.referrals.claim(user.id, code);
    return this.referrals.overview(user.id);
  }

  @Post('coupons/redeem')
  @Throttle(CODE_ATTEMPTS)
  @HttpCode(HttpStatus.OK)
  redeem(@CurrentUser() user: AuthUser, @Body() { code }: ReferralCodeDto) {
    return this.coupons.redeem(user.id, code);
  }
}

/** Le support consulte ; seuls les administrateurs engagent l'argent de Wayicar. */
@Controller('admin')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminReferralsController {
  constructor(
    private readonly referrals: ReferralsService,
    private readonly coupons: CouponsService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  @Get('referrals')
  list(@Query() { status = ReferralStatus.Review, page = 1, pageSize = 20 }: ReferralQueryDto) {
    return this.referrals.list(status, page, pageSize);
  }

  @Post('referrals/:id/decision')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async decide(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { approve, reason }: ReferralDecisionDto,
    @Client() client: ClientContext,
  ) {
    const referral = await this.referrals.decide(actor.id, id, approve, reason);
    await this.audit(actor, client, { action: 'REFERRAL_DECISION', referralId: id, approve });
    return referral;
  }

  @Get('coupons')
  listCoupons(@Query() { page = 1, pageSize = 20 }: PageQueryDto) {
    return this.coupons.list(page, pageSize);
  }

  @Post('coupons')
  @Roles(UserRole.Admin)
  async create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateCouponDto,
    @Client() client: ClientContext,
  ) {
    const coupon = await this.coupons.create(actor.id, dto);
    const { id: couponId, amount, maxRedemptions } = coupon;
    await this.audit(actor, client, {
      action: 'COUPON_REQUESTED',
      couponId,
      amount,
      maxRedemptions,
    });
    return coupon;
  }

  @Post('coupons/:id/approve')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async approve(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Client() client: ClientContext,
  ) {
    const coupon = await this.coupons.approve(actor.id, id);
    await this.audit(actor, client, { action: 'COUPON_APPROVED', couponId: id });
    return coupon;
  }

  @Post('coupons/:id/disable')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async disable(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Client() client: ClientContext,
  ) {
    const coupon = await this.coupons.disable(id);
    await this.audit(actor, client, { action: 'COUPON_DISABLED', couponId: id });
    return coupon;
  }

  private audit(actor: AuthUser, client: ClientContext, metadata: Record<string, unknown>) {
    return this.securityEvents.record({
      type: SecurityEventType.PaymentAdminAction,
      userId: null,
      actorId: actor.id,
      client,
      metadata,
    });
  }
}
