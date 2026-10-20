import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedRequest, IS_PUBLIC, OPTIONAL_AUTH } from '../../common/auth/auth-user';
import { unauthorized } from '../../common/errors/domain-error';
import { SessionService } from './session.service';

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = request.get('authorization')?.split(' ') ?? [];
    if (isPublic) {
      if (scheme === 'Bearer' && token && this.isOptionalAuth(context)) {
        request.user = await this.sessions.authenticate(token).catch(() => undefined);
      }
      return true;
    }

    if (scheme !== 'Bearer' || !token) {
      throw unauthorized('AUTH_REQUIRED', 'Veuillez vous connecter pour continuer.');
    }
    request.user = await this.sessions.authenticate(token);
    return true;
  }

  private isOptionalAuth(context: ExecutionContext): boolean {
    return !!this.reflector.getAllAndOverride<boolean>(OPTIONAL_AUTH, [
      context.getHandler(),
      context.getClass(),
    ]);
  }
}
