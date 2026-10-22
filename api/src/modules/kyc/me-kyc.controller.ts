import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, Client, ClientContext, CurrentUser } from '../../common/auth/auth-user';
import { IdempotencyInterceptor } from '../../common/idempotency/idempotency.interceptor';
import { DEFAULT_SETTINGS } from '../../settings/settings.service';
import { AppealDto, DrivingLicenceDto, IdentityDocumentDto } from './kyc.dto';
import { KycDocumentsService, UploadedSides } from './kyc-documents.service';
import { KycService } from './kyc.service';

/** Marge au-dessus de la limite métier pour laisser le service renvoyer FILE_TOO_LARGE. */
const UPLOAD_HARD_LIMIT = { fileSize: DEFAULT_SETTINGS['kyc.documentMaxBytes'] * 2 };
const SIDES = FileFieldsInterceptor(
  [
    { name: 'front', maxCount: 1 },
    { name: 'back', maxCount: 1 },
  ],
  { limits: UPLOAD_HARD_LIMIT },
);

type SideFiles = { front?: Express.Multer.File[]; back?: Express.Multer.File[] } | undefined;

const toSides = (files: SideFiles): UploadedSides => ({
  front: files?.front?.[0]?.buffer,
  back: files?.back?.[0]?.buffer,
});

@Controller('me/kyc')
export class MeKycController {
  constructor(
    private readonly kyc: KycService,
    private readonly documents: KycDocumentsService,
  ) {}

  @Get()
  status(@CurrentUser() user: AuthUser) {
    return this.kyc.getView(user.id);
  }

  @Post('documents/identity')
  @UseInterceptors(SIDES, IdempotencyInterceptor)
  identity(
    @CurrentUser() user: AuthUser,
    @Body() dto: IdentityDocumentDto,
    @UploadedFiles() files: SideFiles,
    @Client() client: ClientContext,
  ) {
    return this.documents.uploadIdentity(user.id, dto, toSides(files), client);
  }

  @Post('documents/driving-licence')
  @UseInterceptors(SIDES, IdempotencyInterceptor)
  drivingLicence(
    @CurrentUser() user: AuthUser,
    @Body() dto: DrivingLicenceDto,
    @UploadedFiles() files: SideFiles,
    @Client() client: ClientContext,
  ) {
    return this.documents.uploadDrivingLicence(user.id, dto, toSides(files), client);
  }

  @Post('documents/selfie')
  @UseInterceptors(FileInterceptor('file', { limits: UPLOAD_HARD_LIMIT }), IdempotencyInterceptor)
  selfie(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Client() client: ClientContext,
  ) {
    return this.documents.uploadSelfie(user.id, file?.buffer, client);
  }

  @Post('submit')
  @HttpCode(HttpStatus.OK)
  submit(@CurrentUser() user: AuthUser, @Client() client: ClientContext) {
    return this.kyc.submit(user.id, client);
  }

  @Post('appeal')
  @HttpCode(HttpStatus.OK)
  appeal(@CurrentUser() user: AuthUser, @Body() dto: AppealDto, @Client() client: ClientContext) {
    return this.kyc.appeal(user.id, dto.message, client);
  }
}
