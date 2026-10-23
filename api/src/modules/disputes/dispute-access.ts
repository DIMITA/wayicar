import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { notDisputeParty } from './disputes.errors';
import { Actor } from './dispute-journal';
import { DisputeViewer } from './disputes.view';
import { Dispute } from './entities/dispute.entity';

export const isStaffUser = (user: AuthUser) =>
  user.roles.includes(UserRole.Support) || user.roles.includes(UserRole.Admin);

export const isAdminUser = (user: AuthUser) => user.roles.includes(UserRole.Admin);

export const staffActor = (user: AuthUser, client: ClientContext | null = null): Actor => ({
  id: user.id,
  role: isAdminUser(user) ? 'ADMIN' : 'SUPPORT',
  client,
});

/** Locataire, propriétaire ou équipe ; personne d'autre ne consulte le dossier (MFC-11B §6). */
export function viewerOf(dispute: Dispute, user: AuthUser): DisputeViewer {
  if (dispute.renterId === user.id) return { kind: 'PARTY', party: 'RENTER', userId: user.id };
  if (dispute.ownerId === user.id) return { kind: 'PARTY', party: 'OWNER', userId: user.id };
  if (isStaffUser(user)) return { kind: 'STAFF', userId: user.id };
  throw notDisputeParty();
}

export function actorOf(
  viewer: DisputeViewer,
  user: AuthUser,
  client: ClientContext | null,
): Actor {
  return viewer.kind === 'PARTY'
    ? { id: user.id, role: viewer.party, client }
    : staffActor(user, client);
}
