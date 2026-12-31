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
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { IdempotencyInterceptor } from '../../common/idempotency/idempotency.interceptor';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { DEFAULT_SETTINGS } from '../../settings/settings.service';
import { Delegable, FleetPermission } from '../../common/auth/delegation';
import { UserRole } from '../users/entities/user.entity';
import { VehicleDocumentsService } from './vehicle-documents.service';
import { VehiclePhotosService } from './vehicle-photos.service';
import { PhotoOrderDto, VehicleDocumentDto, VehiclePhotoDto } from './vehicles.dto';

/** Marge au-dessus des limites métier pour laisser les services renvoyer FILE_TOO_LARGE. */
const DOCUMENT_LIMIT = { fileSize: DEFAULT_SETTINGS['vehicles.documentMaxBytes'] * 2 };
const PHOTO_LIMIT = { fileSize: DEFAULT_SETTINGS['vehicles.photoMaxBytes'] * 2 };

export enum Side {
  Front = 'FRONT',
  Back = 'BACK',
}

type SideFiles = { front?: Express.Multer.File[]; back?: Express.Multer.File[] } | undefined;

const Id = () => Param('id', ParseUUIDPipe);

/** Documents (MFC-03B) et photos (MFC-03C) du véhicule. */
@Controller('me/vehicles/:id')
@Roles(UserRole.Owner)
@Delegable(FleetPermission.Vehicles)
export class MeVehicleMediaController {
  constructor(
    private readonly documents: VehicleDocumentsService,
    private readonly photos: VehiclePhotosService,
  ) {}

  @Post('documents')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'front', maxCount: 1 },
        { name: 'back', maxCount: 1 },
      ],
      { limits: DOCUMENT_LIMIT },
    ),
  )
  uploadDocument(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: VehicleDocumentDto,
    @UploadedFiles() files: SideFiles,
  ) {
    return this.documents.upload(user.id, id, dto, {
      front: files?.front?.[0]?.buffer,
      back: files?.back?.[0]?.buffer,
    });
  }

  @Get('documents')
  listDocuments(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.documents.list(user.id, id);
  }

  @Delete('documents/:documentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeDocument(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ) {
    return this.documents.remove(user.id, id, documentId);
  }

  @Get('documents/:documentId/:side')
  @Header('Cache-Control', 'no-store')
  async documentFile(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Param('side', new ParseEnumPipe(Side)) side: Side,
  ) {
    const { content, mime } = await this.documents.ownerFile(user.id, id, documentId, side);
    return documentStream(content, mime);
  }

  @Post('photos')
  @UseInterceptors(FileInterceptor('file', { limits: PHOTO_LIMIT }), IdempotencyInterceptor)
  uploadPhoto(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Body() dto: VehiclePhotoDto,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    return this.photos.upload(user.id, id, file?.buffer, dto.angle);
  }

  @Get('photos')
  listPhotos(@CurrentUser() user: AuthUser, @Id() id: string) {
    return this.photos.list(user.id, id);
  }

  @Put('photos/order')
  reorder(@CurrentUser() user: AuthUser, @Id() id: string, @Body() dto: PhotoOrderDto) {
    return this.photos.reorder(user.id, id, dto.photoIds);
  }

  @Post('photos/:photoId/main')
  @HttpCode(HttpStatus.OK)
  setMain(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ) {
    return this.photos.setMain(user.id, id, photoId);
  }

  @Delete('photos/:photoId')
  removePhoto(
    @CurrentUser() user: AuthUser,
    @Id() id: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
  ) {
    return this.photos.remove(user.id, id, photoId);
  }
}

/** Un PDF peut embarquer du script : téléchargé plutôt qu'ouvert dans le navigateur. */
export function documentStream(content: Buffer, mime: string): StreamableFile {
  const disposition = mime === 'application/pdf' ? 'attachment; filename="document.pdf"' : 'inline';
  return new StreamableFile(content, { type: mime, disposition });
}
