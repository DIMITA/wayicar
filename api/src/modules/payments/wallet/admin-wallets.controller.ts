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
import {
  AuthUser,
  Client,
  ClientContext,
  CurrentUser,
  Roles,
} from '../../../common/auth/auth-user';
import { SecurityEventType } from '../../security-events/security-event.entity';
import { SecurityEventsService } from '../../security-events/security-events.service';
import { UserRole } from '../../users/entities/user.entity';
import { AdjustmentStatus } from '../entities/wallet.entity';
import { WalletAdminService } from './wallet-admin.service';
import {
  AdjustmentQueryDto,
  WalletAdjustmentDto,
  WalletCreditDto,
  WalletStatusDto,
} from './wallet.dto';

/** Le support consulte ; seuls les administrateurs changent un statut ou un solde. */
@Controller('admin/wallets')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminWalletsController {
  constructor(
    private readonly wallets: WalletAdminService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  @Get('summary')
  summary() {
    return this.wallets.summary();
  }

  @Get('adjustments')
  adjustments(@Query() query: AdjustmentQueryDto) {
    return this.wallets.listAdjustments(
      query.status ?? AdjustmentStatus.Pending,
      query.page ?? 1,
      query.pageSize ?? 20,
    );
  }

  @Post('adjustments/:id/approve')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async approve(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Client() client: ClientContext,
  ) {
    const adjustment = await this.wallets.approve(actor.id, id);
    await this.audit(actor, client, { action: 'WALLET_ADJUSTMENT_APPROVED', adjustmentId: id });
    return adjustment;
  }

  @Post('adjustments/:id/reject')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async reject(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Client() client: ClientContext,
  ) {
    const adjustment = await this.wallets.reject(actor.id, id);
    await this.audit(actor, client, { action: 'WALLET_ADJUSTMENT_REJECTED', adjustmentId: id });
    return adjustment;
  }

  @Get(':userId')
  detail(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.wallets.detail(userId);
  }

  @Post(':userId/status')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async changeStatus(
    @CurrentUser() actor: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: WalletStatusDto,
    @Client() client: ClientContext,
  ) {
    const wallet = await this.wallets.changeStatus(userId, dto.status, dto.reason);
    await this.audit(actor, client, { action: 'WALLET_STATUS', walletOf: userId, ...dto });
    return wallet;
  }

  @Post(':userId/adjustments')
  @Roles(UserRole.Admin)
  async adjust(
    @CurrentUser() actor: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: WalletAdjustmentDto,
    @Client() client: ClientContext,
  ) {
    const adjustment = await this.wallets.requestAdjustment(
      actor.id,
      userId,
      dto.amount,
      dto.reason,
    );
    await this.audit(actor, client, {
      action: 'WALLET_ADJUSTMENT_REQUESTED',
      walletOf: userId,
      adjustmentId: adjustment.id,
      amount: dto.amount,
    });
    return adjustment;
  }

  @Post(':userId/credits')
  @Roles(UserRole.Admin)
  async credit(
    @CurrentUser() actor: AuthUser,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: WalletCreditDto,
    @Client() client: ClientContext,
  ) {
    const adjustment = await this.wallets.requestCredit(actor.id, userId, dto);
    await this.audit(actor, client, {
      action: 'WALLET_CREDIT_REQUESTED',
      walletOf: userId,
      adjustmentId: adjustment.id,
      amount: dto.amount,
    });
    return adjustment;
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
