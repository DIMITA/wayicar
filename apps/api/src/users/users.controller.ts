import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { DeviceTokenDto } from './dto/device-token.dto';
import { SignPhotoUploadDto } from './dto/sign-photo-upload.dto';

@Controller('users')
@UseGuards(AuthGuard('jwt'))
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@Req() req: any) {
    return this.users.findById(req.user.userId);
  }

  @Patch('me')
  update(@Req() req: any, @Body() dto: UpdateUserDto) {
    return this.users.updateProfile(req.user.userId, dto);
  }

  @Post('me/device-token')
  registerToken(@Req() req: any, @Body() dto: DeviceTokenDto) {
    return this.users.registerDeviceToken(req.user.userId, dto.fcmToken, dto.platform);
  }

  @Post('me/photo/upload-signature')
  @Throttle({ short: { limit: 20, ttl: 60 * 60 * 1000 } })
  signPhotoUpload(@Req() req: any, @Body() dto: SignPhotoUploadDto) {
    return this.users.signProfilePhotoUpload(req.user.userId, dto.publicId);
  }
}
