import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  AuthUser,
  Client,
  ClientContext,
  CurrentUser,
  Public,
  Roles,
} from '../../common/auth/auth-user';
import { SettingsService } from '../../settings/settings.service';
import { UserRole } from '../users/entities/user.entity';
import { ChargeAttachment } from './charge-attachment.service';
import { operatorChoices } from './domain/payer';
import { PaymentAdminService } from './payment-admin.service';
import { PaymentHistoryService } from './payment-history.service';
import {
  ConfirmCheckoutDto,
  PageQueryDto,
  PayoutAccountCodeDto,
  PayoutAccountDto,
  TransactionQueryDto,
} from './payments.dto';
import { toPayoutView, toReceiptView } from './payments.view';
import { PayoutAccountsService, toPayoutAccountView } from './payout-accounts.service';
import { PayoutsService } from './payouts.service';
import { ReceiptDocumentsService } from './receipt-documents.service';
import { ReceiptsService } from './receipts.service';

const Id = (name: string) => Param(name, ParseUUIDPipe);

/** Espace utilisateur du paiement : historique, reçus, revenus et coordonnées de versement. */
@Controller()
export class MePaymentsController {
  constructor(
    private readonly history: PaymentHistoryService,
    private readonly attachments: ChargeAttachment,
    private readonly admin: PaymentAdminService,
    private readonly receipts: ReceiptsService,
    private readonly documents: ReceiptDocumentsService,
    private readonly accounts: PayoutAccountsService,
    private readonly payouts: PayoutsService,
    private readonly settings: SettingsService,
  ) {}

  @Get('me/payments/transactions')
  transactions(@CurrentUser() user: AuthUser, @Query() query: TransactionQueryDto) {
    return this.history.list(user.id, query);
  }

  @Get('me/payments/transactions/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="transactions-wayicar.csv"')
  @Header('Cache-Control', 'no-store')
  export(@CurrentUser() user: AuthUser, @Query() query: TransactionQueryDto) {
    return this.history.exportCsv(user.id, query);
  }

  @Get('me/payments/transactions/:id')
  transaction(@CurrentUser() user: AuthUser, @Id('id') id: string) {
    return this.history.get(user.id, id);
  }

  /** Ouverture du SDK de paiement dans l'application. */
  @Get('me/payments/checkout/:paymentId')
  checkout(@CurrentUser() user: AuthUser, @Id('paymentId') paymentId: string) {
    return this.attachments.checkout(user.id, paymentId);
  }

  /** Retour du SDK : la transaction est vérifiée auprès du prestataire avant toute confirmation. */
  @Post('me/payments/checkout/:paymentId/confirm')
  @HttpCode(HttpStatus.OK)
  confirmCheckout(
    @CurrentUser() user: AuthUser,
    @Id('paymentId') paymentId: string,
    @Body() dto: ConfirmCheckoutDto,
  ) {
    return this.attachments.confirm(user.id, paymentId, dto.transactionId);
  }

  /** Opérateurs Mobile Money proposés au paiement et au versement. */
  @Get('payments/operators')
  @Public()
  operators() {
    return operatorChoices(this.settings.get('payments.mobileMoneyOperators'));
  }

  /** Bilan financier d'une réservation, selon le rôle de l'utilisateur. */
  @Get('payments/bookings/:bookingId')
  bookingSummary(@CurrentUser() user: AuthUser, @Id('bookingId') bookingId: string) {
    return this.admin.summary(user, bookingId);
  }

  @Get('me/receipts')
  async listReceipts(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    const result = await this.receipts.list(user.id, false, query.page ?? 1, query.pageSize ?? 20);
    return { ...result, items: result.items.map(toReceiptView) };
  }

  /** Factures et avoirs : client pour un locataire, commission pour un propriétaire. */
  @Get('me/invoices')
  async listInvoices(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    const result = await this.receipts.list(user.id, true, query.page ?? 1, query.pageSize ?? 20);
    return { ...result, items: result.items.map(toReceiptView) };
  }

  /** Reçu, justificatif, facture ou avoir. */
  @Get('me/receipts/:id/pdf')
  @Header('Cache-Control', 'no-store')
  async receiptPdf(@CurrentUser() user: AuthUser, @Id('id') id: string) {
    const file = await this.documents.download(user, id);
    return new StreamableFile(file.content, {
      type: file.contentType,
      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  @Get('me/receipts/:id')
  async receipt(@CurrentUser() user: AuthUser, @Id('id') id: string) {
    return toReceiptView(await this.receipts.get(user, id));
  }

  @Get('me/payout-account')
  @Roles(UserRole.Owner)
  async payoutAccount(@CurrentUser() user: AuthUser) {
    return toPayoutAccountView(await this.accounts.get(user.id));
  }

  /** Code SMS lié aux coordonnées demandées, exigé par PUT /me/payout-account. */
  @Post('me/payout-account/code')
  @Roles(UserRole.Owner)
  @HttpCode(HttpStatus.OK)
  payoutAccountCode(@CurrentUser() user: AuthUser, @Body() dto: PayoutAccountCodeDto) {
    return this.accounts.requestCode(user.id, dto);
  }

  @Put('me/payout-account')
  @Roles(UserRole.Owner)
  async savePayoutAccount(
    @CurrentUser() user: AuthUser,
    @Body() dto: PayoutAccountDto,
    @Client() client: ClientContext,
  ) {
    return toPayoutAccountView(await this.accounts.save(user.id, dto, client));
  }

  @Get('me/payouts')
  @Roles(UserRole.Owner)
  async listPayouts(@CurrentUser() user: AuthUser, @Query() query: PageQueryDto) {
    const result = await this.payouts.list(
      { ownerId: user.id },
      query.page ?? 1,
      query.pageSize ?? 20,
    );
    return { ...result, items: result.items.map(toPayoutView) };
  }

  @Get('me/payouts/overview')
  @Roles(UserRole.Owner)
  async overview(@CurrentUser() user: AuthUser) {
    const overview = await this.payouts.overview(user.id);
    return {
      ...overview,
      openPayout: overview.openPayout ? toPayoutView(overview.openPayout) : null,
    };
  }

  @Get('me/payouts/:id')
  @Roles(UserRole.Owner)
  async payout(@CurrentUser() user: AuthUser, @Id('id') id: string) {
    return toPayoutView(await this.payouts.getOwned(user.id, id));
  }
}
