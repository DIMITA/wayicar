import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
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
import { VehicleAction } from './domain/vehicle-status';
import { documentStream, Side } from './me-vehicle-media.controller';
import { VehicleDocumentsService } from './vehicle-documents.service';
import { VehicleExpiryService } from './vehicle-expiry.service';
import { VehicleLifecycleService } from './vehicle-lifecycle.service';
import { VehicleMaintenanceService } from './vehicle-maintenance.service';
import { VehicleModerationService } from './vehicle-moderation.service';
import { VehiclePhotosService } from './vehicle-photos.service';
import { VehiclePricingService } from './vehicle-pricing.service';
import {
  AdminVehicleQueryDto,
  ApproveVehicleDto,
  ExtendMaintenanceDto,
  MaintenanceDto,
  VehicleMessageDto,
  RejectDocumentDto,
  ResolveMaintenanceDto,
  VehicleDecisionDto,
} from './vehicles.dto';

const Id = () => Param('id', ParseUUIDPipe);
const MaintenanceId = () => Param('maintenanceId', ParseUUIDPipe);

/**
 * Back-office véhicules. Support : consultation, suspension (MFC-03 §9), demande de remplacement
 * d'un document, incidents. Validation, refus, publication et suppression : administrateur.
 */
@Controller('admin/vehicles')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminVehiclesController {
  constructor(
    private readonly moderation: VehicleModerationService,
    private readonly documents: VehicleDocumentsService,
    private readonly photos: VehiclePhotosService,
    private readonly pricing: VehiclePricingService,
    private readonly maintenance: VehicleMaintenanceService,
    private readonly lifecycle: VehicleLifecycleService,
    private readonly expiry: VehicleExpiryService,
  ) {}

  @Get()
  queue(@Query() query: AdminVehicleQueryDto) {
    return this.moderation.queue(query.status);
  }

  /** Déclenchement manuel tant qu'aucun planificateur n'est en place. */
  @Post('maintenance/expiry')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  runExpiry() {
    return this.expiry.runMaintenance();
  }

  @Get('documents/:documentId/:side')
  @Header('Cache-Control', 'no-store')
  async documentFile(
    @CurrentUser() actor: AuthUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Param('side', new ParseEnumPipe(Side)) side: Side,
    @Client() client: ClientContext,
  ) {
    const { content, mime } = await this.documents.staffFile(actor.id, documentId, side, client);
    return documentStream(content, mime);
  }

  @Post('documents/:documentId/accept')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  acceptDocument(
    @CurrentUser() actor: AuthUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ) {
    return this.documents.accept(actor.id, documentId);
  }

  @Post('documents/:documentId/reject')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  rejectDocument(
    @CurrentUser() actor: AuthUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Body() dto: RejectDocumentDto,
  ) {
    return this.documents.reject(actor.id, documentId, dto.reason, dto.message);
  }

  @Post('documents/:documentId/request-replacement')
  @HttpCode(HttpStatus.OK)
  requestReplacement(
    @CurrentUser() actor: AuthUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Body() dto: VehicleMessageDto,
  ) {
    return this.documents.requestReplacement(actor.id, documentId, dto.message);
  }

  @Post('photos/:photoId/approve')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  approvePhoto(@CurrentUser() actor: AuthUser, @Param('photoId', ParseUUIDPipe) photoId: string) {
    return this.photos.approve(actor.id, photoId);
  }

  @Post('photos/:photoId/reject')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  rejectPhoto(
    @CurrentUser() actor: AuthUser,
    @Param('photoId', ParseUUIDPipe) photoId: string,
    @Body() dto: VehicleMessageDto,
  ) {
    return this.photos.reject(actor.id, photoId, dto.message);
  }

  @Post('price-rules/:ruleId/suspend')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  suspendRule(@CurrentUser() actor: AuthUser, @Param('ruleId', ParseUUIDPipe) ruleId: string) {
    return this.pricing.suspendRule(actor.id, ruleId);
  }

  @Get(':id')
  detail(@Id() id: string) {
    return this.moderation.detail(id);
  }

  @Get(':id/price-rules')
  priceRules(@Id() id: string) {
    return this.pricing.rulesOf(id);
  }

  @Get(':id/history')
  history(@CurrentUser() actor: AuthUser, @Id() id: string) {
    return this.lifecycle.history(actor, id);
  }

  @Post(':id/approve')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  approve(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: ApproveVehicleDto,
    @Client() client: ClientContext,
  ) {
    return this.moderation.approve(actor.id, id, dto.comment, client);
  }

  @Post(':id/request-changes')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  requestChanges(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: VehicleDecisionDto,
    @Client() client: ClientContext,
  ) {
    return this.decide(actor, id, VehicleAction.RequestChanges, dto, client);
  }

  @Post(':id/reject')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  reject(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: VehicleDecisionDto,
    @Client() client: ClientContext,
  ) {
    return this.decide(actor, id, VehicleAction.Reject, dto, client);
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  suspend(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: VehicleDecisionDto,
    @Client() client: ClientContext,
  ) {
    return this.decide(actor, id, VehicleAction.Suspend, dto, client);
  }

  @Post(':id/reinstate')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  reinstate(@CurrentUser() actor: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.moderation.decide({
      actorId: actor.id,
      vehicleId: id,
      action: VehicleAction.Reinstate,
      client,
    });
  }

  @Post(':id/unpublish')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  unpublish(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @Body() dto: VehicleDecisionDto,
    @Client() client: ClientContext,
  ) {
    return this.decide(actor, id, VehicleAction.Unpublish, dto, client);
  }

  /** Suppression définitive (MFC-03I §9 : administrateur uniquement). */
  @Delete(':id')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  purge(@CurrentUser() actor: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.lifecycle.purge(actor.id, id, client);
  }

  @Get(':id/maintenances')
  maintenances(@CurrentUser() actor: AuthUser, @Id() id: string) {
    return this.maintenance.list(actor, id);
  }

  @Post(':id/maintenances')
  createMaintenance(@CurrentUser() actor: AuthUser, @Id() id: string, @Body() dto: MaintenanceDto) {
    return this.maintenance.create(actor, id, dto);
  }

  @Patch(':id/maintenances/:maintenanceId')
  extend(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @MaintenanceId() maintenanceId: string,
    @Body() dto: ExtendMaintenanceDto,
  ) {
    return this.maintenance.extend(actor, id, maintenanceId, new Date(dto.endAt));
  }

  @Post(':id/maintenances/:maintenanceId/resolve')
  @HttpCode(HttpStatus.OK)
  resolve(
    @CurrentUser() actor: AuthUser,
    @Id() id: string,
    @MaintenanceId() maintenanceId: string,
    @Body() dto: ResolveMaintenanceDto,
  ) {
    return this.maintenance.resolve(actor, id, maintenanceId, dto.resolution);
  }

  @Post(':id/maintenances/:maintenanceId/close')
  @HttpCode(HttpStatus.OK)
  close(@CurrentUser() actor: AuthUser, @Id() id: string, @MaintenanceId() maintenanceId: string) {
    return this.maintenance.close(actor, id, maintenanceId);
  }

  private decide(
    actor: AuthUser,
    vehicleId: string,
    action: VehicleAction,
    dto: VehicleDecisionDto,
    client: ClientContext,
  ) {
    return this.moderation.decide({
      actorId: actor.id,
      vehicleId,
      action,
      client,
      reason: dto.reason,
      message: dto.message,
    });
  }
}
