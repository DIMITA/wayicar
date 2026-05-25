import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { SignVehiclePhotoUploadDto } from './dto/sign-vehicle-photo-upload.dto';
import { VehiclePhotoUploadSignatureService } from './upload-signature.service';

@Controller()
@UseGuards(AuthGuard('jwt'))
export class VehiclesController {
  constructor(
    private readonly uploadSignature: VehiclePhotoUploadSignatureService,
  ) {}

  @Post('users/me/vehicle-photo/upload-signature')
  @Throttle({ short: { limit: 20, ttl: 60 * 60 * 1000 } })
  signPhotoUpload(@Req() req: any, @Body() dto: SignVehiclePhotoUploadDto) {
    return this.uploadSignature.sign(req.user.userId, dto.publicId);
  }
}
