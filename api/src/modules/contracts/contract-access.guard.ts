import { Injectable } from '@nestjs/common';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { SecurityEventType } from '../security-events/security-event.entity';
import { ContractJournal } from './contract-journal';
import { ContractStore } from './contract.store';
import { actionForbidden, contractNotFound } from './contracts.errors';
import { accessOf, ContractAccess, ContractPermission, isAllowed } from './domain/contract-access';
import { ContractDocument } from './entities/contract-document.entity';

/**
 * Contrôle d'accès aux documents (MFC-07E §6) : parties, support et administration. Un tiers reçoit
 * 404 et sa tentative est journalisée (MFC-07G PRV-007).
 */
@Injectable()
export class ContractAccessGuard {
  constructor(
    private readonly store: ContractStore,
    private readonly journal: ContractJournal,
  ) {}

  async document(
    user: AuthUser,
    client: ClientContext,
    documentId: string,
  ): Promise<{ document: ContractDocument; access: ContractAccess }> {
    const document = await this.store.getDocument(documentId);
    const access = await this.check(user, client, document, { documentId });
    return { document, access };
  }

  async check(
    user: AuthUser,
    client: ClientContext,
    parties: { renterId: string; ownerId: string },
    target: Record<string, unknown>,
  ): Promise<ContractAccess> {
    const access = accessOf(user, parties);
    if (access) return access;
    await this.journal.security(
      SecurityEventType.ContractAccessDenied,
      { id: user.id, role: 'USER', client },
      target,
      'FAILURE',
    );
    throw contractNotFound();
  }

  require(access: ContractAccess, permission: ContractPermission): void {
    if (!isAllowed(access, permission)) throw actionForbidden();
  }
}
