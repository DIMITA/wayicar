import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { AuthenticatedRequest } from '../../common/auth/auth-user';
import { ACTING_FOR_HEADER, DELEGABLE, FleetPermission } from '../../common/auth/delegation';
import { forbidden } from '../../common/errors/domain-error';
import { Booking } from '../bookings/entities/booking.entity';
import { UserRole, UserStatus } from '../users/entities/user.entity';
import { FleetAction, FleetMember, MembershipStatus } from './entities/fleet.entity';

const refused = () =>
  forbidden('DELEGATION_FORBIDDEN', 'Le propriétaire ne vous a pas donné ce droit.');

/**
 * Un gestionnaire agit au nom d'un propriétaire (WF-36). Après ce garde, la requête porte
 * l'identité du propriétaire et `actorId` garde la personne réelle. Tout est refusé par défaut :
 * seules les routes marquées `@Delegable` acceptent l'en-tête.
 */
@Injectable()
export class DelegationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(FleetMember) private readonly members: Repository<FleetMember>,
    @InjectRepository(FleetAction) private readonly actions: Repository<FleetAction>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const ownerId = request.get(ACTING_FOR_HEADER);
    const { user } = request;
    if (!ownerId || !user) return true;

    const permission = this.reflector.getAllAndOverride<FleetPermission | null | undefined>(
      DELEGABLE,
      [context.getHandler(), context.getClass()],
    );
    if (!permission || !isUUID(ownerId)) throw refused();
    const member = await this.members.findOne({
      where: { ownerId, userId: user.id, status: MembershipStatus.Active },
      relations: { owner: true },
    });
    if (!member?.permissions.includes(permission) || member.owner?.status !== UserStatus.Active) {
      throw refused();
    }
    const { id } = request.params;
    if (permission === FleetPermission.Bookings && id) await this.assertRentedOut(ownerId, id);
    if (request.method !== 'GET') {
      await this.actions.save(
        this.actions.create({
          ownerId,
          actorId: user.id,
          permission,
          method: request.method,
          path: request.path.slice(0, 255),
        }),
      );
    }
    request.user = { ...user, id: ownerId, roles: [UserRole.Owner], actorId: user.id };
    return true;
  }

  /** Les locations que le propriétaire fait lui-même comme conducteur restent privées. */
  private async assertRentedOut(ownerId: string, bookingId: unknown): Promise<void> {
    const owned =
      isUUID(bookingId) &&
      (await this.members.manager.existsBy(Booking, { id: bookingId as string, ownerId }));
    if (!owned) throw refused();
  }
}
