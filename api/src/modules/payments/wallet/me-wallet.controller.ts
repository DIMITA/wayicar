import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, CurrentUser } from '../../../common/auth/auth-user';
import { SettingsService } from '../../../settings/settings.service';
import { Wallet, WalletWithdrawal } from '../entities/wallet.entity';
import { ConfirmCheckoutDto, PageQueryDto } from '../payments.dto';
import { WalletCreditsService } from './wallet-credits.service';
import { WalletStore } from './wallet-store';
import { WalletTopUpsService } from './wallet-top-ups.service';
import { WalletWithdrawalsService } from './wallet-withdrawals.service';
import {
  TopUpDto,
  WalletOperationQueryDto,
  WalletPreferencesDto,
  WithdrawalDto,
} from './wallet.dto';
import { Feature } from '../../../settings/feature.guard';

const toWithdrawalView = (withdrawal: WalletWithdrawal) => ({
  id: withdrawal.id,
  status: withdrawal.status,
  amount: withdrawal.amount,
  currency: withdrawal.currency,
  operator: withdrawal.operator,
  phoneMasked: withdrawal.phoneMasked,
  requestedAt: withdrawal.requestedAt,
  completedAt: withdrawal.completedAt,
});

/** Wallet de l'utilisateur connecté (MFC-06B §3). */
@Controller('me/wallet')
export class MeWalletController {
  constructor(
    @InjectRepository(Wallet) private readonly wallets: Repository<Wallet>,
    private readonly store: WalletStore,
    private readonly topUps: WalletTopUpsService,
    private readonly withdrawals: WalletWithdrawalsService,
    private readonly credits: WalletCreditsService,
    private readonly settings: SettingsService,
  ) {}

  @Get()
  async get(@CurrentUser() user: AuthUser) {
    const wallet = await this.store.open(user.id);
    return {
      status: wallet.status,
      statusReason: wallet.statusReason,
      currency: 'XOF' as const,
      balance: await this.store.balance(user.id),
      withdrawable: await this.store.withdrawable(user.id),
      credits: await this.credits.list(user.id),
      refundToWallet: wallet.refundToWallet,
      payoutToWallet: wallet.payoutToWallet,
      limits: {
        minTopUpAmount: this.settings.get('wallet.minTopUpAmount'),
        maxTopUpAmount: this.settings.get('wallet.maxTopUpAmount'),
        maxBalance: this.settings.get('wallet.maxBalance'),
        minWithdrawalAmount: this.settings.get('wallet.minWithdrawalAmount'),
        maxWithdrawalPerDay: this.settings.get('wallet.maxWithdrawalPerDay'),
      },
    };
  }

  @Patch()
  async choose(@CurrentUser() user: AuthUser, @Body() dto: WalletPreferencesDto) {
    const { refundToWallet, payoutToWallet } = await this.store.open(user.id);
    await this.wallets.update(
      { userId: user.id },
      {
        refundToWallet: dto.refundToWallet ?? refundToWallet,
        payoutToWallet: dto.payoutToWallet ?? payoutToWallet,
      },
    );
    return this.get(user);
  }

  @Get('operations')
  operations(@CurrentUser() user: AuthUser, @Query() query: WalletOperationQueryDto) {
    return this.store.operations(user.id, {
      ...query,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
    });
  }

  @Post('top-ups')
  @Feature('features.walletTopUps')
  topUp(@CurrentUser() user: AuthUser, @Body() dto: TopUpDto) {
    return this.topUps.request(user.id, dto);
  }

  @Get('top-ups/:id')
  getTopUp(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.topUps.view(user.id, id);
  }

  @Post('top-ups/:id/confirm')
  @HttpCode(HttpStatus.OK)
  confirmTopUp(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmCheckoutDto,
  ) {
    return this.topUps.confirm(user.id, id, dto.transactionId);
  }

  @Post('withdrawals')
  async withdraw(@CurrentUser() user: AuthUser, @Body() dto: WithdrawalDto) {
    return toWithdrawalView(await this.withdrawals.request(user.id, dto.amount, dto.operator));
  }

  @Get('withdrawals')
  async listWithdrawals(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    const result = await this.withdrawals.list(user.id, query.page ?? 1, query.pageSize ?? 20);
    return { ...result, items: result.items.map(toWithdrawalView) };
  }
}
