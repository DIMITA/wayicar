import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { IdempotencyInterceptor } from '../../common/idempotency/idempotency.interceptor';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { Delegable, FleetPermission } from '../../common/auth/delegation';
import { UserRole } from '../users/entities/user.entity';
import { VehicleLifecycleService } from './vehicle-lifecycle.service';
import { VehiclePricingService } from './vehicle-pricing.service';
import {
  CreateVehicleDto,
  PriceRuleDto,
  QuoteQueryDto,
  UpdateVehicleDto,
  VehicleFeaturesDto,
  VehiclePricingDto,
} from './vehicles.dto';
import { VehiclesService } from './vehicles.service';

const Id = () => Param('id', ParseUUIDPipe);

/** Fiche, équipements, tarifs, soumission et cycle de vie (MFC-03A, E, F, G, I). */
@Controller('me/vehicles')
@Roles(UserRole.Owner)
@Delegable(FleetPermission.Vehicles)
export class MeVehiclesController {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly pricing: VehiclePricingService,
    private readonly lifecycle: VehicleLifecycleService,
  ) {}

  @Post()
  @UseInterceptors(IdempotencyInterceptor)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateVehicleDto) {
    return this.vehicles.create(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.vehicles.list(user.id);
  }

  @Get(':id')
  detail(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.vehicles.detail(user.id, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: UpdateVehicleDto) {
    return this.vehicles.update(user.id, id, dto);
  }

  @Put(':id/features')
  features(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: VehicleFeaturesDto) {
    return this.vehicles.updateFeatures(user.id, id, dto);
  }

  @Put(':id/pricing')
  @Delegable(FleetPermission.Pricing)
  updatePricing(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: VehiclePricingDto) {
    return this.pricing.updatePricing(user.id, id, dto);
  }

  @Get(':id/price-rules')
  @Delegable(FleetPermission.Pricing)
  rules(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.pricing.listRules(user.id, id);
  }

  @Post(':id/price-rules')
  @Delegable(FleetPermission.Pricing)
  createRule(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: PriceRuleDto) {
    return this.pricing.createRule(user.id, id, dto);
  }

  @Delete(':id/price-rules/:ruleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delegable(FleetPermission.Pricing)
  deleteRule(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
  ) {
    return this.pricing.deleteRule(user.id, id, ruleId);
  }

  @Get(':id/quote')
  @Delegable(FleetPermission.Pricing)
  quote(@CurrentUser() user: AuthUser, @Id() id: string, @Query() query: QuoteQueryDto) {
    return this.pricing.ownerQuote(user.id, id, query);
  }

  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  submit(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.vehicles.submit(user.id, id);
  }

  @Post(':id/pause')
  @HttpCode(HttpStatus.OK)
  pause(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.lifecycle.pause(user.id, id);
  }

  @Post(':id/resume')
  @HttpCode(HttpStatus.OK)
  resume(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.lifecycle.resume(user.id, id);
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @Delegable(null)
  archive(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.lifecycle.archive(user.id, id);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @Delegable(null)
  restore(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.lifecycle.restore(user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delegable(null)
  remove(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.lifecycle.delete(user.id, id);
  }

  @Get(':id/history')
  history(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.lifecycle.history({ ...user, roles: [UserRole.Owner] }, id);
  }
}
