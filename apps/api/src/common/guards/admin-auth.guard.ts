import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const token = req.headers['x-admin-service-token'];
    const expected = this.config.get<string>('ADMIN_SERVICE_TOKEN');
    if (!token || token !== expected) throw new ForbiddenException();
    // Optionally read admin user info from a separate header set by admin app
    req.adminUser = { id: req.headers['x-admin-id'] || null };
    return true;
  }
}
