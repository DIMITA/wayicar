import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { KycService } from './kyc.service';
import { RejectKycDto } from './dto/reject-kyc.dto';

@Controller('admin/kyc')
@UseGuards(AdminAuthGuard)
export class KycAdminController {
  constructor(private readonly kyc: KycService) {}

  @Get()
  list(@Query('page') page?: string) {
    return this.kyc.adminListPending(Number(page || 1));
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.kyc.adminGetById(id);
  }

  @Patch(':id/approve')
  approve(@Param('id') id: string, @Req() req: any) {
    return this.kyc.adminApprove(id, req.adminUser?.id ?? null);
  }

  @Patch(':id/reject')
  reject(@Param('id') id: string, @Req() req: any, @Body() dto: RejectKycDto) {
    return this.kyc.adminReject(id, req.adminUser?.id ?? null, dto.reason);
  }
}
