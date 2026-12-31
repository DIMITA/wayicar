import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Injectable,
  Param,
  ParseUUIDPipe,
  PipeTransform,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, Client, ClientContext, CurrentUser } from '../../common/auth/auth-user';
import { forbidden, notFound } from '../../common/errors/domain-error';
import { IdempotencyInterceptor } from '../../common/idempotency/idempotency.interceptor';
import { DEFAULT_SETTINGS } from '../../settings/settings.service';
import { InspectionParty } from './domain/inspection-signing';
import { InspectionPhase } from './entities/inspection.entity';
import { InspectionQueryService } from './inspection-query.service';
import { InspectionsService } from './inspections.service';
import { DamageDto, MediaDto, ReadingsDto, InspectionReasonDto, SignDto } from './inspections.dto';
import { PHASE_SEGMENTS, toDamageView, toMediaView, toReportView } from './inspections.view';
import { ReturnClaimService } from './return-claim.service';

/** Marge au-dessus des limites métier pour laisser le service renvoyer MEDIA_TOO_LARGE. */
const MEDIA_LIMIT = { fileSize: DEFAULT_SETTINGS['inspections.videoMaxBytes'] * 2 };

@Injectable()
class ParsePhasePipe implements PipeTransform<string, InspectionPhase> {
  transform(value: string): InspectionPhase {
    const phase = (Object.keys(PHASE_SEGMENTS) as InspectionPhase[]).find(
      (key) => PHASE_SEGMENTS[key] === value,
    );
    if (!phase) throw notFound('INSPECTION_PHASE_UNKNOWN', 'Utilisez check-in ou check-out.');
    return phase;
  }
}

const Id = () => Param('id', ParseUUIDPipe);
const Phase = () => Param('phase', ParsePhasePipe);

/**
 * États des lieux d'une réservation (MFC-08), pour le locataire et le propriétaire. Consultation
 * aussi ouverte au support et à l'administration.
 */
@Controller('bookings/:id')
export class InspectionsController {
  constructor(
    private readonly inspections: InspectionsService,
    private readonly query: InspectionQueryService,
    private readonly claims: ReturnClaimService,
  ) {}

  @Get('inspections')
  overview(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.query.overview(user, id, client);
  }

  @Get('inspections/report')
  report(@CurrentUser() user: AuthUser, @Id() id: string, @Client() client: ClientContext) {
    return this.query.report(user, id, client);
  }

  @Post('inspections/:phase')
  @HttpCode(HttpStatus.OK)
  async open(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    await this.inspections.open(ctx, phase);
    return this.query.one(user, id, phase, client);
  }

  @Get('inspections/:phase')
  one(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Client() client: ClientContext,
  ) {
    return this.query.one(user, id, phase, client);
  }

  @Put('inspections/:phase/readings')
  async readings(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Body() dto: ReadingsDto,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    await this.inspections.updateReadings(ctx, phase, dto);
    return this.query.one(user, id, phase, client);
  }

  @Post('inspections/:phase/media')
  @UseInterceptors(FileInterceptor('file', { limits: MEDIA_LIMIT }), IdempotencyInterceptor)
  async addMedia(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Body() dto: MediaDto,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    const media = await this.inspections.addMedia(ctx, phase, dto, file?.buffer);
    return toMediaView(media, phase, user.id);
  }

  @Delete('inspections/:phase/media/:mediaId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeMedia(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    await this.inspections.removeMedia(ctx, phase, mediaId);
  }

  @Get('inspections/:phase/media/:mediaId/file')
  @Header('Cache-Control', 'private, no-store')
  async mediaFile(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Client() client: ClientContext,
  ) {
    const file = await this.query.mediaFile(user, id, phase, mediaId, client);
    return new StreamableFile(file.content, { type: file.mime });
  }

  @Post('inspections/:phase/damages')
  @UseInterceptors(IdempotencyInterceptor)
  async declareDamage(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Body() dto: DamageDto,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    return toDamageView(await this.inspections.declareDamage(ctx, phase, dto), user.id);
  }

  @Delete('inspections/:phase/damages/:damageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async withdrawDamage(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Param('damageId', ParseUUIDPipe) damageId: string,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    await this.inspections.withdrawDamage(ctx, phase, damageId);
  }

  @Post('inspections/:phase/sign')
  @HttpCode(HttpStatus.OK)
  async sign(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Body() dto: SignDto,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    await this.inspections.sign(ctx, phase, dto);
    return this.query.one(user, id, phase, client);
  }

  @Post('inspections/:phase/refuse')
  @HttpCode(HttpStatus.OK)
  async refuse(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Body() dto: InspectionReasonDto,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    await this.inspections.refuse(ctx, phase, dto);
    return this.query.one(user, id, phase, client);
  }

  @Get('inspections/:phase/integrity')
  integrity(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Phase() phase: InspectionPhase,
    @Client() client: ClientContext,
  ) {
    return this.query.integrity(user, id, phase, client);
  }

  @Post('return-claim/accept')
  @HttpCode(HttpStatus.OK)
  async acceptClaim(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    this.assertRenter(ctx.party);
    return toReportView(await this.claims.accept(ctx.booking, ctx.actor), ctx);
  }

  @Post('return-claim/contest')
  @HttpCode(HttpStatus.OK)
  async contestClaim(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: InspectionReasonDto,
    @Client() client: ClientContext,
  ) {
    const ctx = await this.inspections.partyOf(user, id, client);
    this.assertRenter(ctx.party);
    return toReportView(await this.claims.contest(ctx.booking, ctx.actor, dto.reason), ctx);
  }

  private assertRenter(party: InspectionParty): void {
    if (party !== InspectionParty.Renter) throw renterOnly();
  }
}

const renterOnly = () =>
  forbidden('CLAIM_RENTER_ONLY', 'Seul le locataire accepte ou conteste les frais du retour.');
