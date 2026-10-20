import { Injectable } from '@nestjs/common';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SecurityEventType } from '../security-events/security-event.entity';
import { ContractAccessGuard } from './contract-access.guard';
import { Actor, ContractJournal } from './contract-journal';
import { ContractLifecycle } from './contract-lifecycle';
import { ContractNotifier } from './contract-notifier';
import { ContractQueryService } from './contract-query.service';
import { ContractStore } from './contract.store';
import { ruleError, versionObsolete, withContractRules } from './contracts.errors';
import { AdminReasonDto, ManualAmendmentDto } from './contracts.dto';
import { ContractAccess, ContractPermission } from './domain/contract-access';
import { ContractRuleError } from './domain/contract-rule-error';
import { missingSigners } from './domain/contract-signing';
import { ContractStatus, isPendingSignature } from './domain/contract-status';
import { ContractDocument } from './entities/contract-document.entity';

/**
 * Actions du support et de l'administration (MFC-07A §9, MFC-07B §11, MFC-07C §9, MFC-07G §10),
 * toutes journalisées (BR-09) avec leur motif.
 */
@Injectable()
export class ContractAdminService {
  constructor(
    private readonly store: ContractStore,
    private readonly access: ContractAccessGuard,
    private readonly lifecycle: ContractLifecycle,
    private readonly query: ContractQueryService,
    private readonly notifier: ContractNotifier,
    private readonly journal: ContractJournal,
    private readonly clock: Clock,
  ) {}

  /**
   * Renvoyer une invitation : relance des signataires d'un document en attente, ou nouvelle version
   * (nouveau délai) d'un document expiré ou refusé (MFC-07B SIG-003).
   */
  async resend(user: AuthUser, client: ClientContext, documentId: string, dto: AdminReasonDto) {
    const { document, actor } = await this.authorize(
      user,
      client,
      documentId,
      ContractPermission.Resend,
    );
    const status = this.store.effective(document);
    if (isPendingSignature(status)) {
      const missing = missingSigners(await this.store.signedParties(document.id));
      await this.notifier.reminder(document, missing);
      await this.journal.record({
        contractId: document.contractId,
        documentId: document.id,
        type: 'INVITATION_RESENT',
        actor,
        details: { reason: dto.reason, parties: missing },
      });
      await this.audit(actor, document, 'RESEND', dto.reason);
      return this.query.document(user, client, document.id);
    }
    const regenerated = await withContractRules(() =>
      this.lifecycle.regenerate(document, actor, 'REISSUED', dto.reason),
    );
    await this.audit(actor, document, 'REISSUE', dto.reason);
    return this.query.document(user, client, regenerated.id);
  }

  /** Régénérer un document non signé avec les données et le modèle actuels (MFC-07A §9). */
  async regenerate(user: AuthUser, client: ClientContext, documentId: string, dto: AdminReasonDto) {
    const { document, actor } = await this.authorize(
      user,
      client,
      documentId,
      ContractPermission.Regenerate,
    );
    const regenerated = await withContractRules(() =>
      this.lifecycle.regenerate(document, actor, 'ADMIN_REGENERATED', dto.reason),
    );
    await this.audit(actor, document, 'REGENERATE', dto.reason);
    return this.query.document(user, client, regenerated.id);
  }

  async cancel(user: AuthUser, client: ClientContext, documentId: string, dto: AdminReasonDto) {
    const { document, actor } = await this.authorize(
      user,
      client,
      documentId,
      ContractPermission.Cancel,
    );
    if (!isPendingSignature(this.store.effective(document))) {
      throw ruleError(new ContractRuleError('CONTRACT_TRANSITION_FORBIDDEN'));
    }
    const cancelled = await this.lifecycle.cancel(document, actor, dto.reason, true);
    if (cancelled.status !== ContractStatus.Cancelled) {
      throw ruleError(new ContractRuleError('CONTRACT_TRANSITION_FORBIDDEN'));
    }
    await this.audit(actor, document, 'CANCEL', dto.reason);
    return this.query.document(user, client, document.id);
  }

  /** Avenant manuel : décision administrative exceptionnelle (MFC-07C §4, §9). */
  async createAmendment(
    user: AuthUser,
    client: ClientContext,
    contractId: string,
    dto: ManualAmendmentDto,
  ) {
    const contract = await this.store.getContract(contractId);
    const access = await this.access.check(user, client, contract, { contractId });
    this.access.require(access, ContractPermission.CreateAmendment);
    const actor: Actor = { id: user.id, role: access, client };
    const amendment = await this.lifecycle.manualAmendment(contract, actor, dto.reason, dto.note);
    await this.audit(actor, amendment, 'CREATE_AMENDMENT', dto.reason);
    return this.query.document(user, client, amendment.id);
  }

  /** Export du dossier de preuve, tracé avec auteur, date et motif (MFC-07G RM-09, CA-08). */
  async exportProof(
    user: AuthUser,
    client: ClientContext,
    documentId: string,
    dto: AdminReasonDto,
  ) {
    const { document, actor } = await this.authorize(
      user,
      client,
      documentId,
      ContractPermission.ExportProof,
      { allowObsolete: true },
    );
    await this.journal.record({
      contractId: document.contractId,
      documentId: document.id,
      type: 'PROOF_EXPORTED',
      actor,
      details: { reason: dto.reason },
    });
    await this.journal.security(SecurityEventType.ContractProofExported, actor, {
      documentId: document.id,
      number: document.number,
      reason: dto.reason,
    });
    return {
      exportedAt: this.clock.now().toISOString(),
      exportedBy: user.id,
      reason: dto.reason,
      ...(await this.query.proofOf(document, ContractAccess.Admin)),
    };
  }

  sweep() {
    return this.lifecycle.sweep();
  }

  private async authorize(
    user: AuthUser,
    client: ClientContext,
    documentId: string,
    permission: ContractPermission,
    { allowObsolete = false } = {},
  ): Promise<{ document: ContractDocument; actor: Actor }> {
    const { document: found, access } = await this.access.document(user, client, documentId);
    this.access.require(access, permission);
    if (found.status === ContractStatus.Superseded && !allowObsolete) {
      const active = await this.store.activeVersionOf(found);
      throw versionObsolete(active?.id ?? null);
    }
    const document = await this.lifecycle.expireIfDue(found);
    return { document, actor: { id: user.id, role: access, client } };
  }

  private async audit(actor: Actor, document: ContractDocument, action: string, reason: string) {
    await this.journal.security(SecurityEventType.ContractAdminAction, actor, {
      action,
      documentId: document.id,
      number: document.number,
      reason,
    });
  }
}
