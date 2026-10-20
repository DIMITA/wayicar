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
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { ContractAdminService } from './contract-admin.service';
import { ContractQueryService } from './contract-query.service';
import { ContractTemplatesService } from './contract-templates.service';
import {
  AdminContractListQueryDto,
  AdminReasonDto,
  CreateTemplateDto,
  ManualAmendmentDto,
  RejectTemplateDto,
  TemplateListQueryDto,
  UpdateTemplateDto,
} from './contracts.dto';
import { TemplateType } from './domain/contract-template';

const Id = () => Param('id', ParseUUIDPipe);

/** Back-office contrats : support (consultation, relance) et administration (MFC-07B §11). */
@Controller('admin/contracts')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminContractsController {
  constructor(
    private readonly query: ContractQueryService,
    private readonly admin: ContractAdminService,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: AdminContractListQueryDto) {
    return this.query.listForStaff(user, query);
  }

  @Post('maintenance/sweep')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  sweep() {
    return this.admin.sweep();
  }

  @Get(':id')
  contract(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.query.staffContract(user, client, id);
  }

  @Post(':id/amendments')
  @Roles(UserRole.Admin)
  amend(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: ManualAmendmentDto,
    @Client() client: ClientContext,
  ) {
    return this.admin.createAmendment(user, client, id, dto);
  }

  @Post('documents/:id/resend')
  @HttpCode(HttpStatus.OK)
  resend(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: AdminReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.admin.resend(user, client, id, dto);
  }

  @Post('documents/:id/regenerate')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  regenerate(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: AdminReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.admin.regenerate(user, client, id, dto);
  }

  @Post('documents/:id/cancel')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  cancel(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: AdminReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.admin.cancel(user, client, id, dto);
  }

  @Post('documents/:id/proof/export')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  exportProof(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: AdminReasonDto,
    @Client() client: ClientContext,
  ) {
    return this.admin.exportProof(user, client, id, dto);
  }
}

/** Modèles de contrat (MFC-07F) : consultation par le support, gestion par l'administration. */
@Controller('admin/contract-templates')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminContractTemplatesController {
  constructor(private readonly templates: ContractTemplatesService) {}

  @Get()
  list(@Query() query: TemplateListQueryDto) {
    return this.templates.list(query);
  }

  @Get('variables/:type')
  variables(@Param('type', new ParseEnumPipe(TemplateType)) type: TemplateType) {
    return this.templates.catalog(type);
  }

  @Get(':id')
  get(@Id() id: string) {
    return this.templates.get(id);
  }

  @Get(':id/preview')
  preview(@Id() id: string) {
    return this.templates.preview(id);
  }

  @Post()
  @Roles(UserRole.Admin)
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateTemplateDto,
    @Client() client: ClientContext,
  ) {
    return this.templates.create(user.id, client, dto);
  }

  @Patch(':id')
  @Roles(UserRole.Admin)
  update(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: UpdateTemplateDto,
    @Client() client: ClientContext,
  ) {
    return this.templates.update(user.id, client, id, dto);
  }

  @Post(':id/submit')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  submit(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.templates.submit(user.id, client, id);
  }

  @Post(':id/reject')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: RejectTemplateDto,
    @Client() client: ClientContext,
  ) {
    return this.templates.reject(user.id, client, id, dto);
  }

  @Post(':id/publish')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  publish(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.templates.publish(user.id, client, id);
  }

  @Post(':id/retire')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  retire(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.templates.retire(user.id, client, id);
  }

  @Delete(':id')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.templates.remove(user.id, client, id);
  }
}
