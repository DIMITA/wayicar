import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { CompaniesService } from './companies.service';
import { CompanySpendingService } from './company-spending.service';
import {
  CompanyBillingDto,
  CompanyDecisionDto,
  CompanyInvoicePaidDto,
  CompanyInvoicesQueryDto,
  CompanyMemberDto,
  CompanyMonthDto,
  CompanyPolicyDto,
  CompanyStatementDto,
  CreateCompanyDto,
  InviteCompanyMemberDto,
} from './companies.dto';
import { CompanyInvoicesService } from '../payments/company/company-invoices.service';
import { CompanyStatus } from './entities/company.entity';
import { Feature } from '../../settings/feature.guard';

const Id = () => Param('id', ParseUUIDPipe);
const InvoiceId = () => Param('invoiceId', ParseUUIDPipe);
const MemberId = () => Param('memberId', ParseUUIDPipe);

/** Compte entreprise (WF-40). Les droits viennent du rôle dans l'entreprise. */
@Controller('me/companies')
export class CompaniesController {
  constructor(
    private readonly companies: CompaniesService,
    private readonly spending: CompanySpendingService,
    private readonly invoices: CompanyInvoicesService,
  ) {}

  @Get()
  mine(@CurrentUser() user: AuthUser) {
    return this.companies.mine(user.id);
  }

  @Post()
  @Feature('features.companies')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCompanyDto) {
    return this.companies.create(user.id, dto);
  }

  @Post('invitations/:memberId/accept')
  @HttpCode(HttpStatus.NO_CONTENT)
  accept(@CurrentUser() user: AuthUser, @MemberId() memberId: string) {
    return this.companies.answer(user.id, memberId, true);
  }

  @Post('invitations/:memberId/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  decline(@CurrentUser() user: AuthUser, @MemberId() memberId: string) {
    return this.companies.answer(user.id, memberId, false);
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.companies.detail(user.id, id);
  }

  @Get(':id/events')
  events(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.companies.history(user.id, id);
  }

  @Put(':id/policy')
  policy(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: CompanyPolicyDto) {
    return this.companies.setPolicy(user.id, id, dto);
  }

  @Post(':id/members')
  invite(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: InviteCompanyMemberDto) {
    return this.companies.invite(user.id, id, dto);
  }

  @Put(':id/members/:memberId')
  updateMember(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @MemberId() memberId: string,
    @Body() dto: CompanyMemberDto,
  ) {
    return this.companies.updateMember(user.id, id, memberId, dto);
  }

  @Delete(':id/members/:memberId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeMember(@CurrentUser() user: AuthUser, @Id() id: string, @MemberId() memberId: string) {
    return this.companies.removeMember(user.id, id, memberId);
  }

  @Get(':id/usage')
  usage(@CurrentUser() user: AuthUser, @Id() id: string, @Query() { month }: CompanyMonthDto) {
    return this.spending.usage(user.id, id, month);
  }

  @Get(':id/billing')
  async billing(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.invoices.billing(await this.companies.managed(user.id, id));
  }

  @Get(':id/invoices/:invoiceId/document')
  async invoiceDocument(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @InvoiceId() invoiceId: string,
  ) {
    const { content, mime, filename } = await this.spending.invoice(user.id, id, invoiceId);
    return new StreamableFile(content, {
      type: mime,
      disposition: `attachment; filename="${filename}"`,
    });
  }

  @Post(':id/invoices/:invoiceId/pay')
  @HttpCode(HttpStatus.OK)
  async payInvoice(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @InvoiceId() invoiceId: string,
  ) {
    const company = await this.companies.managed(user.id, id);
    return this.invoices.payFromWallet(user.id, company, invoiceId);
  }

  @Get(':id/statement')
  async statement(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Query() { month, format }: CompanyStatementDto,
  ) {
    const { content, mime, filename } = await this.spending.statement(user.id, id, month, format);
    return new StreamableFile(content, {
      type: mime,
      disposition: `attachment; filename="${filename}"`,
    });
  }
}

@Controller('admin/companies')
@Roles(UserRole.Admin)
export class AdminCompaniesController {
  constructor(
    private readonly companies: CompaniesService,
    private readonly invoices: CompanyInvoicesService,
  ) {}

  @Get()
  list(
    @Query('status', new ParseEnumPipe(CompanyStatus, { optional: true })) status?: CompanyStatus,
  ) {
    return this.companies.adminList(status);
  }

  @Get('invoices')
  listInvoices(@Query() query: CompanyInvoicesQueryDto) {
    return this.invoices.list(query);
  }

  @Post('invoices/:id/paid')
  @HttpCode(HttpStatus.OK)
  invoicePaid(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() { reference }: CompanyInvoicePaidDto,
  ) {
    return this.invoices.markPaid(user.id, id, reference);
  }

  @Put(':id/billing')
  setBilling(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: CompanyBillingDto) {
    return this.companies.setBilling(user.id, id, dto);
  }

  @Post(':id/decision')
  @HttpCode(HttpStatus.OK)
  decide(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: CompanyDecisionDto) {
    return this.companies.decide(user.id, id, dto);
  }
}
