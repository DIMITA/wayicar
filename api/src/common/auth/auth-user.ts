import {
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';
import { Request } from 'express';
import { UserRole } from '../../modules/users/entities/user.entity';

export interface AuthUser {
  id: string;
  roles: UserRole[];
  sessionId: string;
  /** Gestionnaire qui agit au nom de `id` (WF-36). */
  actorId?: string;
  /** Rôles d'équipe retirés de `roles` : la session n'a pas passé le second facteur. */
  mfaMissing?: boolean;
}

export interface ClientContext {
  ip: string | null;
  userAgent: string | null;
}

export type AuthenticatedRequest = Request & { user?: AuthUser };

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const OPTIONAL_AUTH = 'optionalAuth';
/**
 * Route publique qui reconnaît l'utilisateur s'il envoie un jeton valide (historique de recherche,
 * favoris affichés). Un jeton absent, expiré ou révoqué laisse la requête anonyme, sans erreur.
 */
export const OptionalAuth = () =>
  applyDecorators(SetMetadata(IS_PUBLIC, true), SetMetadata(OPTIONAL_AUTH, true));

export const ROLES = 'roles';
/** Les rôles figurent aussi au contrat OpenAPI : l'administration masque ce qui n'est pas permis. */
export const Roles = (...roles: UserRole[]) =>
  applyDecorators(SetMetadata(ROLES, roles), ApiExtension('x-roles', roles));

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const user = ctx.switchToHttp().getRequest<AuthenticatedRequest>().user;
  if (!user) throw new Error('CurrentUser utilisé sur une route publique');
  return user;
});

/** Utilisateur reconnu sur une route @OptionalAuth(), sinon null. */
export const OptionalUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser | null =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user ?? null,
);

export const Client = createParamDecorator((_: unknown, ctx: ExecutionContext): ClientContext => {
  const request = ctx.switchToHttp().getRequest<Request>();
  return {
    ip: request.ip ?? null,
    userAgent: request.get('user-agent')?.slice(0, 255) ?? null,
  };
});
