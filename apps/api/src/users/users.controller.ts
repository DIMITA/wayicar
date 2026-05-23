import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { DeviceTokenDto } from './dto/device-token.dto';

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
}
