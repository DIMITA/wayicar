import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../modules/users/entities/user.entity';
import { forbidden } from '../errors/domain-error';
import { AuthenticatedRequest, ROLES } from './auth-user';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;
    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (user && required.some((role) => user.roles.includes(role))) return true;
    if (user?.mfaMissing) {
      throw forbidden(
        'MFA_SETUP_REQUIRED',
        'Activez la double authentification, ou reconnectez-vous avec votre code de sécurité.',
      );
    }
    throw forbidden('FORBIDDEN', "Vous n'avez pas les droits nécessaires pour cette action.");
  }
}
