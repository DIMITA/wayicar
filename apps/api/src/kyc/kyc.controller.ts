import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { KycService } from './kyc.service';
import { SignUploadDto } from './dto/sign-upload.dto';
import { SubmitKycDto } from './dto/submit-kyc.dto';

@Controller('kyc')
@UseGuards(AuthGuard('jwt'))
export class KycController {
  constructor(private readonly kyc: KycService) {}

  @Post('upload-signature')
  @Throttle({ short: { limit: 20, ttl: 60 * 60 * 1000 } })
  sign(@Req() req: any, @Body() dto: SignUploadDto) {
    return this.kyc.signUploadForUser(req.user.userId, dto.publicId);
  }

  @Post('submit')
  @Throttle({ short: { limit: 5, ttl: 60 * 60 * 1000 } })
  submit(@Req() req: any, @Body() dto: SubmitKycDto) {
    return this.kyc.submit(req.user.userId, dto);
  }

  @Get('me')
  me(@Req() req: any) {
    return this.kyc.getMyLatest(req.user.userId);
  }
}
